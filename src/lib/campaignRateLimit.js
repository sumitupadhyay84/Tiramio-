const buckets = new Map();
export function allowCampaignRequest(key, { limit = 12, windowMs = 60_000 } = {}) {
  const now = Date.now(); const bucket = buckets.get(key);
  if (!bucket || now - bucket.startedAt >= windowMs) { buckets.set(key, { startedAt: now, count: 1 }); return true; }
  bucket.count += 1; return bucket.count <= limit;
}
