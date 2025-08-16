const crypto = require("crypto");

const useTcp = process.env.USE_REDIS_TCP === "true";
const defaultTTL = 86400; // 24 hours in seconds

let redis;
if (useTcp) {
  // TCP-based Redis connection (recommended for self-hosted Redis or Redis Enterprise)
  const Redis = require("ioredis");
  redis = new Redis(process.env.REDIS_TCP_URI);
} else {
  // REST/HTTP-based Redis connection (Upstash serverless Redis)
  const { Redis } = require("@upstash/redis");
  redis = new Redis({
    url: process.env.REDIS_HTTPS_URL,
    token: process.env.REDIS_HTTPS_TOKEN,
  });
}

/**
 * Save a value in Redis with a TTL and group tracking.
 * - Value is stringified before storing.
 * - Group key helps in bulk invalidation later.
 */
const setCache = async ({ key, value, groupKey, ttl = defaultTTL }) => {
  try {
    const data = JSON.stringify(value);

    // Store value with expiration
    if (useTcp) {
      await redis.set(key, data, "EX", ttl);
    } else {
      await redis.set(key, data, { ex: ttl });
    }

    // Track key inside a group for easier invalidation later i.e. /v2/products/params would be grouped under /v2/products
    await redis.sadd(groupKey, key);

    // Ensure group key itself has an expiry (to avoid memory leaks)
    const currentTtl = await redis.ttl(groupKey);
    if (currentTtl === -1) {
      // Add slight buffer to group key TTL to ensure consistency
      await redis.expire(groupKey, ttl + 60);
    }
  } catch (err) {
    console.error("Redis setCache failed:", err.message);
  }
};

/**
 * Retrieve cached data by key.
 * Returns `null` if cache miss or error.
 */
const getCache = async (key) => {
  try {
    const result = await redis.get(key);
    if (!result) return null;

    console.info(`Redis cache hit. Key: ${key}`);
    return JSON.parse(result);
  } catch (err) {
    console.error("Redis getCache failed:", err.message);
    return null;
  }
};

/**
 * Delete one or multiple cache keys.
 */
const delCache = async (key) => {
  try {
    const keys = Array.isArray(key) ? key : [key];
    return await redis.del(...keys);
  } catch (err) {
    console.error("Redis delCache failed:", err.message);
    return null;
  }
};

/**
 * Retrieve all keys that belong to a group.
 */
const getTrackedKeys = async (groupKey) => {
  try {
    return (await redis.smembers(groupKey)) || [];
  } catch (err) {
    console.error("Redis getTrackedKeys failed:", err.message);
    return [];
  }
};

/**
 * Invalidate all keys inside a group and the group key itself.
 */
const clearCacheGroupedKeys = async (groupKey) => {
  try {
    const keys = await getTrackedKeys(groupKey);
    if (keys.length === 0) return;

    await delCache(keys);
    await delCache(groupKey);
  } catch (err) {
    console.error(
      `Redis clearCacheGroupedKeys failed for groupKey ${groupKey}:`,
      err.message
    );
  }
};

/**
 * Generate a deterministic cache key based on params.
 * - Ensures order of params does not affect cache key.
 * - Uses SHA-256 hash for compactness.
 */
const generateCacheKey = ({ prefix, params }) => {
  const sortedKeys = Object.keys(params || {})
    .filter((k) => params[k] !== undefined && params[k] !== null)
    .sort();

  const serialized = sortedKeys
    .map((key) =>
      Array.isArray(params[key])
        ? `${key}=${params[key].join(",")}`
        : `${key}=${params[key]}`
    )
    .join("&");

  const hash = crypto.createHash("sha256").update(serialized).digest("hex");
  return `${prefix}:${hash}`;
};

module.exports = {
  setCache,
  getCache,
  delCache,
  getTrackedKeys,
  clearCacheGroupedKeys,
  generateCacheKey,
};
