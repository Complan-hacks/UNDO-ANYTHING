interface Bucket {
  timestamps: number[];
}

const minuteBuckets = new Map<string, Bucket>();
const hourBuckets = new Map<string, Bucket>();

const MINUTE_WINDOW_MS = 60 * 1000;
const HOUR_WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_MINUTE = 15;
const MAX_PER_HOUR = 60;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
  reason?: string;
}

export function checkRateLimit(key: string): RateLimitResult {
  const now = Date.now();

  const minBucket = minuteBuckets.get(key) ?? { timestamps: [] };
  minBucket.timestamps = minBucket.timestamps.filter((t) => now - t < MINUTE_WINDOW_MS);

  if (minBucket.timestamps.length >= MAX_PER_MINUTE) {
    const oldest = minBucket.timestamps[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((MINUTE_WINDOW_MS - (now - oldest)) / 1000)
    );
    minuteBuckets.set(key, minBucket);
    return {
      allowed: false,
      retryAfterSeconds,
      reason: `Too many requests. Limit is ${MAX_PER_MINUTE} AI requests per minute. Try again in ${retryAfterSeconds}s.`,
    };
  }

  const hrBucket = hourBuckets.get(key) ?? { timestamps: [] };
  hrBucket.timestamps = hrBucket.timestamps.filter((t) => now - t < HOUR_WINDOW_MS);

  if (hrBucket.timestamps.length >= MAX_PER_HOUR) {
    const oldest = hrBucket.timestamps[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((HOUR_WINDOW_MS - (now - oldest)) / 1000)
    );
    hourBuckets.set(key, hrBucket);
    return {
      allowed: false,
      retryAfterSeconds,
      reason: `Hourly AI request limit (${MAX_PER_HOUR}/hour) reached. Try again later.`,
    };
  }

  minBucket.timestamps.push(now);
  hrBucket.timestamps.push(now);
  minuteBuckets.set(key, minBucket);
  hourBuckets.set(key, hrBucket);

  return { allowed: true };
}
