export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  function writeString(offset: number, str: string) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

export async function renderAudioAtSpeed(
  sourceBuffer: AudioBuffer,
  speed: number
): Promise<AudioBuffer> {
  const clampedSpeed = Math.max(0.25, Math.min(3.0, speed));
  const outLength = Math.max(1, Math.floor(sourceBuffer.length / clampedSpeed));
  const offline = new OfflineAudioContext(
    sourceBuffer.numberOfChannels,
    outLength,
    sourceBuffer.sampleRate
  );

  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;
  src.playbackRate.value = clampedSpeed;
  src.connect(offline.destination);
  src.start(0);

  return offline.startRendering();
}

export interface UntoneResult {
  frequencyHz: number;
  noteName: string;
  octave: number;
  fullNote: string;
  centsOff: number;
  confidence: number;
}

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

export function detectDominantTone(buffer: AudioBuffer): UntoneResult {
  const sampleRate = buffer.sampleRate;
  const channel = buffer.getChannelData(0);

  let startIdx = 0;
  for (let i = 0; i < channel.length; i++) {
    if (Math.abs(channel[i]) > 0.02) {
      startIdx = i;
      break;
    }
  }

  const windowSize = Math.min(8192, channel.length - startIdx);
  if (windowSize < 512) {
    throw new Error("Audio clip is too short or silent to detect a tone.");
  }

  const slice = channel.subarray(startIdx, startIdx + windowSize);
  const minLag = Math.max(2, Math.floor(sampleRate / 4000));
  const maxLag = Math.min(Math.floor(windowSize / 2), Math.floor(sampleRate / 50));
  const halfLen = Math.floor(windowSize / 2);

  const diff = new Float64Array(maxLag + 1);
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    for (let i = 0; i < halfLen; i++) {
      const d = slice[i] - slice[i + lag];
      sum += d * d;
    }
    diff[lag] = sum;
  }

  const cmndf = new Float64Array(maxLag + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    runningSum += diff[lag];
    cmndf[lag] = runningSum > 0 ? (diff[lag] * lag) / runningSum : 1;
  }

  let bestLag = minLag;
  const threshold = 0.15;
  let foundBelow = false;
  for (let lag = minLag + 1; lag < maxLag; lag++) {
    if (cmndf[lag] < threshold) {
      while (lag + 1 < maxLag && cmndf[lag + 1] < cmndf[lag]) {
        lag++;
      }
      bestLag = lag;
      foundBelow = true;
      break;
    }
  }

  if (!foundBelow) {
    let minVal = Infinity;
    for (let lag = minLag; lag <= maxLag; lag++) {
      if (cmndf[lag] < minVal) {
        minVal = cmndf[lag];
        bestLag = lag;
      }
    }
  }

  let refinedLag = bestLag;
  if (bestLag > minLag && bestLag < maxLag) {
    const s0 = cmndf[bestLag - 1];
    const s1 = cmndf[bestLag];
    const s2 = cmndf[bestLag + 1];
    const denom = 2 * (s0 - 2 * s1 + s2);
    if (Math.abs(denom) > 1e-12) {
      refinedLag = bestLag + (s0 - s2) / denom;
    }
  }

  const frequencyHz = sampleRate / refinedLag;
  const confidence = Math.max(0, Math.min(1, 1 - cmndf[bestLag]));

  const midiFloat = 69 + 12 * Math.log2(frequencyHz / 440);
  const midiNearest = Math.round(midiFloat);
  const centsOff = Math.round((midiFloat - midiNearest) * 100);
  const noteName = NOTE_NAMES[((midiNearest % 12) + 12) % 12];
  const octave = Math.floor(midiNearest / 12) - 1;

  return {
    frequencyHz,
    noteName,
    octave,
    fullNote: `${noteName}${octave}`,
    centsOff,
    confidence,
  };
}

// =====================================================
// UNBEAT: Tempo (BPM) detection via onset autocorrelation
// =====================================================
export interface UnbeatResult {
  bpm: number;
  halfOrDoubleBpm: number;
  confidence: number;
  durationSeconds: number;
}

export function detectBpm(buffer: AudioBuffer): UnbeatResult {
  const sr = buffer.sampleRate;
  const mono = new Float32Array(buffer.length);
  const chCount = buffer.numberOfChannels;
  for (let c = 0; c < chCount; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < buffer.length; i++) {
      mono[i] += data[i] / chCount;
    }
  }

  if (buffer.duration < 1.5) {
    throw new Error("Audio clip should be at least 1.5 seconds long to measure BPM.");
  }

  // 10ms energy frames -> 100 frames/sec
  const frameRate = 100;
  const hop = Math.max(1, Math.floor(sr / frameRate));
  const numFrames = Math.floor(mono.length / hop);
  const energy = new Float64Array(numFrames);

  for (let f = 0; f < numFrames; f++) {
    const start = f * hop;
    let sumSq = 0;
    for (let i = 0; i < hop; i++) {
      const s = mono[start + i];
      sumSq += s * s;
    }
    energy[f] = Math.sqrt(sumSq / hop);
  }

  // Half-wave rectified onset envelope
  const onset = new Float64Array(numFrames);
  let meanOnset = 0;
  for (let f = 1; f < numFrames; f++) {
    const diff = energy[f] - energy[f - 1];
    onset[f] = diff > 0 ? diff : 0;
    meanOnset += onset[f];
  }
  meanOnset /= Math.max(1, numFrames);

  if (meanOnset < 1e-5) {
    throw new Error("Audio appears silent or flat without rhythmic transients.");
  }

  for (let f = 0; f < numFrames; f++) {
    onset[f] = Math.max(0, onset[f] - meanOnset * 0.6);
  }

  const minBpm = 55;
  const maxBpm = 200;
  const minLag = Math.floor((60 * frameRate) / maxBpm);
  const maxLag = Math.ceil((60 * frameRate) / minBpm);

  let bestScore = -1;
  let bestBpm = 120;
  let zeroLag = 0;
  for (let i = 0; i < numFrames; i++) {
    zeroLag += onset[i] * onset[i];
  }

  for (let lag = minLag; lag <= maxLag; lag++) {
    let ac = 0;
    const limit = numFrames - lag;
    for (let i = 0; i < limit; i++) {
      ac += onset[i] * onset[i + lag];
    }
    const bpmCandidate = (60 * frameRate) / lag;
    // Gentle prior favoring 80-160 BPM to avoid half-time bias
    const prior = Math.exp(-0.5 * Math.pow((bpmCandidate - 115) / 55, 2));
    const score = (ac / Math.max(1e-9, zeroLag)) * (0.85 + 0.15 * prior);
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpmCandidate;
    }
  }

  const roundedBpm = Math.round(bestBpm * 10) / 10;
  const alt =
    roundedBpm >= 130
      ? Math.round((roundedBpm / 2) * 10) / 10
      : Math.round(roundedBpm * 2 * 10) / 10;

  return {
    bpm: roundedBpm,
    halfOrDoubleBpm: alt,
    confidence: Math.max(0, Math.min(1, bestScore * 1.4)),
    durationSeconds: buffer.duration,
  };
}

// =====================================================
// UNNOISE: Pure-TS Radix-2 FFT Spectral Subtraction
// =====================================================
function fftInPlace(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

export interface UnnoiseResult {
  denoisedBuffer: AudioBuffer;
  estimatedNoiseReductionDb: number;
}

export async function denoiseAudioBuffer(
  sourceBuffer: AudioBuffer,
  strength = 1.0
): Promise<UnnoiseResult> {
  const sr = sourceBuffer.sampleRate;
  const chCount = sourceBuffer.numberOfChannels;
  const len = sourceBuffer.length;
  const fftSize = 1024;
  const hop = 256;

  // Build Hann window
  const win = new Float64Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / fftSize));
  }

  const ctx = new OfflineAudioContext(chCount, len, sr);
  const outBuffer = ctx.createBuffer(chCount, len, sr);

  let totalInRms = 0;
  let totalOutRms = 0;

  for (let c = 0; c < chCount; c++) {
    const raw = sourceBuffer.getChannelData(c);
    // 1st-order 80Hz high-pass filter to reduce rumble
    const rc = 1 / (2 * Math.PI * 80);
    const dt = 1 / sr;
    const alphaHp = rc / (rc + dt);
    const hp = new Float32Array(len);
    hp[0] = raw[0];
    for (let i = 1; i < len; i++) {
      hp[i] = alphaHp * (hp[i - 1] + raw[i] - raw[i - 1]);
    }

    const frames: Array<{ re: Float64Array; im: Float64Array; rms: number }> = [];
    for (let pos = 0; pos + fftSize <= len; pos += hop) {
      const re = new Float64Array(fftSize);
      const im = new Float64Array(fftSize);
      let sumSq = 0;
      for (let i = 0; i < fftSize; i++) {
        const v = hp[pos + i] * win[i];
        re[i] = v;
        sumSq += v * v;
      }
      fftInPlace(re, im, false);
      frames.push({ re, im, rms: Math.sqrt(sumSq / fftSize) });
    }

    if (frames.length === 0) {
      outBuffer.getChannelData(c).set(raw);
      continue;
    }

    // Estimate noise profile from quietest 15% of frames
    const sortedIndices = frames
      .map((f, idx) => ({ idx, rms: f.rms }))
      .sort((a, b) => a.rms - b.rms);
    const noiseFrameCount = Math.max(1, Math.floor(frames.length * 0.15));
    const noiseMag = new Float64Array(fftSize);
    for (let k = 0; k < noiseFrameCount; k++) {
      const f = frames[sortedIndices[k].idx];
      for (let bin = 0; bin < fftSize; bin++) {
        noiseMag[bin] += Math.hypot(f.re[bin], f.im[bin]) / noiseFrameCount;
      }
    }

    const out = new Float64Array(len);
    const norm = new Float64Array(len);
    const overSub = 1.6 * Math.max(0.4, Math.min(2.0, strength));
    const gainFloor = 0.08;

    for (let fIdx = 0; fIdx < frames.length; fIdx++) {
      const pos = fIdx * hop;
      const { re, im } = frames[fIdx];
      for (let bin = 0; bin < fftSize; bin++) {
        const mag = Math.hypot(re[bin], im[bin]);
        const nMag = noiseMag[bin];
        const ratio = nMag / Math.max(1e-9, mag);
        const gain = Math.max(gainFloor, 1 - overSub * ratio * ratio);
        re[bin] *= gain;
        im[bin] *= gain;
      }
      fftInPlace(re, im, true);
      for (let i = 0; i < fftSize; i++) {
        out[pos + i] += re[i] * win[i];
        norm[pos + i] += win[i] * win[i];
      }
    }

    const dest = outBuffer.getChannelData(c);
    for (let i = 0; i < len; i++) {
      const sample = norm[i] > 1e-6 ? out[i] / norm[i] : hp[i];
      dest[i] = Math.max(-1, Math.min(1, sample));
      totalInRms += raw[i] * raw[i];
      totalOutRms += dest[i] * dest[i];
    }
  }

  const ratio = Math.sqrt(totalInRms / Math.max(1e-12, totalOutRms));
  const reductionDb = Math.max(0, Math.round(20 * Math.log10(Math.max(1, ratio)) * 10) / 10);

  return {
    denoisedBuffer: outBuffer,
    estimatedNoiseReductionDb: reductionDb,
  };
}

// =====================================================
// UNMIX: Stereo Mid/Side Vocal vs Instrumental Separator
// =====================================================
export interface UnmixResult {
  vocalsBuffer: AudioBuffer;
  instrumentalBuffer: AudioBuffer;
}

export function separateStereoMidSide(buffer: AudioBuffer): UnmixResult {
  if (buffer.numberOfChannels < 2) {
    throw new Error(
      "Unmix browser Mid/Side separation requires a stereo (2-channel) audio file."
    );
  }

  const sr = buffer.sampleRate;
  const len = buffer.length;
  const L = buffer.getChannelData(0);
  const R = buffer.getChannelData(1);

  const ctx = new OfflineAudioContext(2, len, sr);
  const vocalsBuffer = ctx.createBuffer(2, len, sr);
  const instrumentalBuffer = ctx.createBuffer(2, len, sr);

  const vL = vocalsBuffer.getChannelData(0);
  const vR = vocalsBuffer.getChannelData(1);
  const iL = instrumentalBuffer.getChannelData(0);
  const iR = instrumentalBuffer.getChannelData(1);

  // Low-pass filter for mono bass retention (~160 Hz)
  const lpRc = 1 / (2 * Math.PI * 160);
  const dt = 1 / sr;
  const lpAlpha = dt / (lpRc + dt);
  let lowBass = 0;

  // High-pass filter for vocals above ~140 Hz
  const hpRc = 1 / (2 * Math.PI * 140);
  const hpAlpha = hpRc / (hpRc + dt);
  let prevMid = 0;
  let prevVoc = 0;

  for (let i = 0; i < len; i++) {
    const mid = (L[i] + R[i]) * 0.5;
    const side = (L[i] - R[i]) * 0.5;

    lowBass = lowBass + lpAlpha * (mid - lowBass);
    const inst = Math.max(-1, Math.min(1, side + lowBass * 0.85));
    iL[i] = inst;
    iR[i] = Math.max(-1, Math.min(1, -side + lowBass * 0.85));

    const vocRaw = mid - Math.abs(side) * 0.35 - lowBass * 0.7;
    const vocHp = hpAlpha * (prevVoc + vocRaw - prevMid);
    prevMid = vocRaw;
    prevVoc = vocHp;
    const vocClamped = Math.max(-1, Math.min(1, vocHp));
    vL[i] = vocClamped;
    vR[i] = vocClamped;
  }

  return { vocalsBuffer, instrumentalBuffer };
}

// =====================================================
// UNCHORD: 12-Bin Chromagram Chord Detector
// =====================================================
export interface ChordSegment {
  startSec: number;
  endSec: number;
  chord: string;
  confidence: number;
}

export interface UnchordResult {
  segments: ChordSegment[];
  uniqueChords: string[];
  primaryChord: string;
}

function goertzelPower(samples: Float32Array, sr: number, freqHz: number): number {
  const n = samples.length;
  const k = (n * freqHz) / sr;
  const omega = (2 * Math.PI * k) / n;
  const coeff = 2 * Math.cos(omega);
  let q0 = 0;
  let q1 = 0;
  let q2 = 0;
  for (let i = 0; i < n; i++) {
    q0 = coeff * q1 - q2 + samples[i];
    q2 = q1;
    q1 = q0;
  }
  return Math.max(0, q1 * q1 + q2 * q2 - q1 * q2 * coeff);
}

export function detectChords(buffer: AudioBuffer): UnchordResult {
  const sr = buffer.sampleRate;
  const mono = buffer.getChannelData(0);
  const windowSec = 0.5;
  const winSamples = Math.min(8192, Math.max(2048, Math.floor(sr * windowSec)));
  const hop = Math.max(1024, Math.floor(sr * 0.5));

  const templates: Array<{ suffix: string; intervals: number[] }> = [
    { suffix: "", intervals: [0, 4, 7] }, // Major
    { suffix: "m", intervals: [0, 3, 7] }, // Minor
    { suffix: "7", intervals: [0, 4, 7, 10] }, // Dominant 7
  ];

  const rawWindows: ChordSegment[] = [];

  for (let start = 0; start + winSamples <= mono.length; start += hop) {
    const slice = mono.subarray(start, start + winSamples);
    let sumSq = 0;
    for (let i = 0; i < slice.length; i++) sumSq += slice[i] * slice[i];
    const rms = Math.sqrt(sumSq / slice.length);
    if (rms < 0.012) continue;

    const chroma = new Float64Array(12);
    // Sum energy from MIDI 36 (C2 = 65.4Hz) to MIDI 83 (B5 = 987.8Hz)
    for (let midi = 36; midi <= 83; midi++) {
      const freq = 440 * Math.pow(2, (midi - 69) / 12);
      if (freq >= sr * 0.45) continue;
      const p = goertzelPower(slice, sr, freq);
      chroma[midi % 12] += Math.sqrt(p);
    }

    let chromaNorm = 0;
    for (let i = 0; i < 12; i++) chromaNorm += chroma[i] * chroma[i];
    chromaNorm = Math.sqrt(chromaNorm);
    if (chromaNorm < 1e-6) continue;
    for (let i = 0; i < 12; i++) chroma[i] /= chromaNorm;

    let bestChord = "C";
    let bestScore = -1;

    for (let root = 0; root < 12; root++) {
      for (const tpl of templates) {
        const vec = new Float64Array(12);
        tpl.intervals.forEach((iv, idx) => {
          vec[(root + iv) % 12] = idx === 0 ? 1.25 : 1.0;
        });
        let vecNorm = 0;
        for (let i = 0; i < 12; i++) vecNorm += vec[i] * vec[i];
        vecNorm = Math.sqrt(vecNorm);

        let dot = 0;
        for (let i = 0; i < 12; i++) {
          dot += chroma[i] * (vec[i] / vecNorm);
        }

        if (dot > bestScore) {
          bestScore = dot;
          bestChord = `${NOTE_NAMES[root]}${tpl.suffix}`;
        }
      }
    }

    rawWindows.push({
      startSec: Math.round((start / sr) * 10) / 10,
      endSec: Math.round(((start + hop) / sr) * 10) / 10,
      chord: bestChord,
      confidence: Math.max(0, Math.min(1, bestScore)),
    });
  }

  if (rawWindows.length === 0) {
    throw new Error("Audio clip is too quiet or too short to detect chords.");
  }

  // Merge consecutive identical chords
  const segments: ChordSegment[] = [];
  for (const w of rawWindows) {
    const last = segments[segments.length - 1];
    if (last && last.chord === w.chord) {
      last.endSec = w.endSec;
      last.confidence = Math.max(last.confidence, w.confidence);
    } else {
      segments.push({ ...w });
    }
  }

  const counts = new Map<string, number>();
  for (const s of segments) {
    counts.set(s.chord, (counts.get(s.chord) ?? 0) + (s.endSec - s.startSec));
  }
  const uniqueChords = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => c);

  return {
    segments,
    uniqueChords,
    primaryChord: uniqueChords[0] ?? "Unknown",
  };
}
