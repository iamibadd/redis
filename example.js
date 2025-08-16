const {
  generateCacheKey,
  getCache,
  setCache,
  clearCacheGroupedKeys,
} = require("./index");

const REDIS_CACHE_PREFIX = "/v2/products"; // Prefix for product-related cache
const REDIS_CACHE_GROUP_KEY = `${REDIS_CACHE_PREFIX}:all`; // Group for all product queries

// Mock DB function (replace with actual DB calls)
const getProductsFromDB = async (params) => params;
const updateProductInDb = async (productId, data) => {
  return { productId, ...data };
};

/**
 * Controller: Fetch all products (with Redis cache)
 * - First checks Redis cache
 * - If cache miss, fetches from DB and stores in Redis
 */
const getAllProducts = async (req, res) => {
  const params = { ...req.query };

  // Generate deterministic cache key based on request query params
  const cacheKey = generateCacheKey({
    prefix: REDIS_CACHE_PREFIX,
    params,
  });

  // Try fetching from cache
  const cached = await getCache(cacheKey);
  if (cached) {
    return res.status(200).json({ data: cached, source: "cache" });
  }

  // If cache miss, fetch from DB
  const products = await getProductsFromDB(params);

  // Store results in Redis for future requests
  await setCache({
    key: cacheKey,
    value: products,
    groupKey: REDIS_CACHE_GROUP_KEY,
  });

  return res.status(200).json({ data: products, source: "db" });
};

/**
 * Controller: Update a product
 * - Updates product in DB
 * - Invalidates all product-related cache so subsequent reads are fresh
 */
const updateProduct = async (req, res) => {
  const productId = req.params.productId;
  const data = req.body.product;

  await updateProductInDb(productId, data);

  // Invalidate all product cache since data changed
  await clearCacheGroupedKeys(REDIS_CACHE_GROUP_KEY);

  return res.status(200).json({ message: "Product updated!" });
};

module.exports = { getAllProducts, updateProduct };
