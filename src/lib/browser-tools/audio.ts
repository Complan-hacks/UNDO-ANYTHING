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
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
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

  // Find first window with meaningful amplitude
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

  // Normalized autocorrelation (YIN-inspired CMNDF simplified) for 50 Hz - 4000 Hz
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

  // Normalize by cumulative mean
  const cmndf = new Float64Array(maxLag + 1);
  cmndf[0] = 1;
  let runningSum = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    runningSum += diff[lag];
    cmndf[lag] = runningSum > 0 ? (diff[lag] * lag) / runningSum : 1;
  }

  // Find first local minimum below threshold 0.15, else global minimum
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

  // Parabolic interpolation around bestLag for sub-sample precision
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
