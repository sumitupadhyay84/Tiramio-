const buckets = new Map();
const MAX_BUCKETS = 50000;
let nextSweepAt = 0;

export function allowCampaignRequest(key, { limit = 12, windowMs = 60_000 } = {}) {
  const now = Date.now();
  if (now >= nextSweepAt) {
    for (const [bucketKey, value] of buckets) {
      if (now >= value.resetAt) buckets.delete(bucketKey);
    }
    nextSweepAt = now + 30_000;
  }

  const bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    if (buckets.size >= MAX_BUCKETS) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) buckets.delete(oldestKey);
    }
    buckets.set(key, { startedAt: now, count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}
