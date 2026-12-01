// services/productService.js
import api from "../../../api/axios";

// ============================================
// HELPERS
// ============================================

const parsePrice = (val) => {
  if (typeof val === "number") return val;
  if (typeof val === "string") return parseFloat(val.replace(/[^0-9.]/g, "")) || 0;
  return 0;
};

const normalizeProduct = (product) => {
  if (!product) return null;

  const orgPrice = parsePrice(product.price);
  const mrpPrice = parsePrice(product.mrp) || orgPrice;

  return {
    ...product,
    _id: product._id || product.id,
    title: product.title || product.name || "Product",
    name: product.name || product.title || "Product",
    img: product.img || product.image || product.image_url,
    slug: product.slug || null,
    rating: Number(product.rating) || 4.5,
    stock: Number(product.stock) || 0,
    category: product.category || "Uncategorized",
    sizes: typeof product.sizes === "string"
      ? product.sizes.split(",").map(s => s.trim()).filter(Boolean)
      : (Array.isArray(product.sizes) ? product.sizes : []),
    price: {
      org: orgPrice,
      mrp: mrpPrice,
      off: mrpPrice > orgPrice ? Math.round(((mrpPrice - orgPrice) / mrpPrice) * 100) : 0,
    },
  };
};

const extractData = (response) => {
  const raw = response?.data ?? response;

  if (raw && Array.isArray(raw.data)) {
    return {
      data: raw.data.map(normalizeProduct),
      pagination: raw.pagination || {}
    };
  }

  if (Array.isArray(raw)) {
    return raw.map(normalizeProduct);
  }

  if (raw && typeof raw === "object" && (raw.id || raw._id)) {
    return normalizeProduct(raw);
  }

  return raw;
};

const extractList = (response) => {
  const raw = response?.data ?? response;
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.data)) return raw.data;
  return [];
};

const imageFrom = (value) => {
  if (Array.isArray(value)) {
    const first = value[0];
    return typeof first === "string" ? first : first?.url || first?.image_url || "";
  }
  if (typeof value === "string") return value.split(",")[0]?.trim() || "";
  return value?.url || value?.image_url || "";
};

// ============================================
// PRODUCTS
// ============================================

export const getAllProducts = async (filter = "") => {
  const url = filter ? `/products?${filter}` : "/products";
  const response = await api.get(url);
  return extractData(response);
};

export const getProductsByCategory = async (category, limit = 12) => {
  const response = await api.get(`/products?category=${encodeURIComponent(category)}&limit=${limit}&sort=price_desc`);
  return extractData(response);
};

export const getProductsBySegment = async (segment, limit = 12) => {
  const response = await api.get(`/products?segment=${encodeURIComponent(segment)}&limit=${limit}&sort=price_desc`);
  return extractData(response);
};

export const getProductsBySort = async (sort, limit = 12) => {
  const response = await api.get(`/products?sort=${encodeURIComponent(sort)}&limit=${limit}`);
  return extractData(response);
};

export const searchProducts = async (query, limit = 24) => {
  const response = await api.get(`/products?search=${encodeURIComponent(query)}&limit=${limit}`);
  return extractData(response);
};

export const getProductDetails = async (idOrSlug) => {
  const isSlug = idOrSlug && isNaN(idOrSlug);
  const url = isSlug ? `/products/slug/${idOrSlug}` : `/products/${idOrSlug}`;
  const response = await api.get(url);
  return normalizeProduct(response?.data ?? response);
};

export const getHotProducts = async (limit = 10) => {
  const response = await api.get(`/products/hot?limit=${limit}`);
  return extractData(response);
};

export const getFeaturedProducts = async (limit = 10) => {
  const response = await api.get(`/products/featured?limit=${limit}`);
  return extractData(response);
};

export const getLatestProducts = async (limit = 10) => {
  const response = await api.get(`/products/latest?limit=${limit}`);
  return extractData(response);
};

export const getMarketplaceCategories = async () => {
  const response = await api.get("/products/categories?include_subcategories=true");
  return response?.data || [];
};

export const createCategory = async (data) => {
  return await api.post("/products/categories", data);
};

export const updateCategory = async (id, data) => {
  return await api.put(`/products/categories/${id}`, data);
};

export const deleteCategory = async (id, fallbackCategoryId = null) => {
  return await api.delete(`/products/categories/${id}`, {
    data: { fallback_category_id: fallbackCategoryId }
  });
};

export const createSubcategory = async (data) => {
  return await api.post("/products/subcategories", data);
};

export const getPersonalizedFeed = async (limit = 12) => {
  const response = await api.get(`/products/feed?limit=${limit}`);
  return extractData(response);
};

// ============================================
// FUNERAL PRODUCTS / SERVICE BOOKINGS
// ============================================

/** Coffin inventory available to the signed-in tenant/branch. */
export const getCoffinsForShop = async (params = {}) => {
  const response = await api.get("/coffins", { params });
  return extractList(response).map((coffin) => {
    const id = coffin.coffin_id || coffin.id || coffin._id;
    const amount = parsePrice(coffin.exact_price ?? coffin.price ?? coffin.price_kes);
    const image = imageFrom(coffin.images || coffin.image_urls || coffin.image || coffin.image_url);
    const title = coffin.name || coffin.type || coffin.coffin_name || "Coffin";

    return {
      ...coffin,
      _id: `coffin:${id}`,
      id: `coffin:${id}`,
      product_id: id,
      source_id: id,
      source_type: "coffin",
      title,
      name: title,
      category: "Coffins",
      img: image,
      image,
      price: { org: amount, mrp: amount, off: 0 },
      stock: Number(coffin.quantity_available ?? coffin.quantity ?? coffin.stock ?? 0),
    };
  });
};

/** Flower samples are booking choices, not priced stock items. */
export const getFlowersForShop = async (params = {}) => {
  const response = await api.get("/florist/flower-samples/", { params });
  return extractList(response).map((flower) => {
    const id = flower.arrangement_id || flower.id || flower._id;
    const title = flower.title || flower.name || "Flower arrangement";
    const image = imageFrom(flower.images || flower.image || flower.image_url);

    return {
      ...flower,
      _id: `flower:${id}`,
      id: `flower:${id}`,
      product_id: id,
      source_id: id,
      source_type: "flower",
      title,
      name: title,
      category: "Flowers",
      img: image,
      image,
      booking_only: true,
    };
  });
};

/** Load the three catalogs separately so a temporarily unavailable service does not hide the others. */
export const getOnlineShopCatalog = async (params = {}) => {
  const [productsResult, coffinsResult, flowersResult] = await Promise.allSettled([
    getAllProducts(typeof params.productsFilter === "string" ? params.productsFilter : ""),
    getCoffinsForShop(params.coffins || {}),
    getFlowersForShop(params.flowers || {}),
  ]);

  return {
    products: productsResult.status === "fulfilled" ? (productsResult.value?.data || productsResult.value || []) : [],
    coffins: coffinsResult.status === "fulfilled" ? coffinsResult.value : [],
    flowers: flowersResult.status === "fulfilled" ? flowersResult.value : [],
    errors: {
      products: productsResult.status === "rejected" ? productsResult.reason : null,
      coffins: coffinsResult.status === "rejected" ? coffinsResult.reason : null,
      flowers: flowersResult.status === "rejected" ? flowersResult.reason : null,
    },
  };
};

/** Create a real inventory-backed coffin reservation. */
export const createCoffinReservation = async (data) => {
  return api.post("/coffins/orders", data);
};

/** Create a real florist booking for one or more selected arrangements. */
export const createFlowerBooking = async (data) => {
  return api.post("/florist/bookings", data);
};

// ============================================
// CART
// ============================================

export const getCart = async () => {
  return await api.get("/cart");
};

export const addToCart = async (token, data) => {
  return await api.post("/cart", data);
};

export const updateCartItem = async (token, recordId, quantity) => {
  return await api.put(`/cart/${recordId}`, { quantity });
};

export const removeFromCart = async (token, recordId) => {
  return await api.delete(`/cart/${recordId}`);
};

// ============================================
// ORDERS
// ============================================

export const placeOrder = async (token, data) => {
  return await api.post("/orders/place", data, {
    headers: { Authorization: `Bearer ${token}` },
  });
};

export const directOrder = async (token, data) => {
  return await api.post("/orders/direct", data, {
    headers: { Authorization: token ? `Bearer ${token}` : undefined },
  });
};

export const getOrders = async (token) => {
  return await api.get("/orders", {
    headers: { Authorization: `Bearer ${token}` },
  });
};

// ============================================
// ADMIN
// ============================================

export const getAdminOrders = async () => {
  return await api.get("/orders");
};

export const getAdminStats = async () => {
  return await api.get("/orders/stats");
};

export const updateOrderStatus = async (orderId, status) => {
  return await api.patch(`/orders/${orderId}/status`, { status });
};

export const adminCreateProduct = async (data) => {
  return await api.post("/products", data);
};

export const adminUpdateProduct = async (productId, data) => {
  return await api.put(`/products/${productId}`, data);
};

export const adminDeleteProduct = async (productId) => {
  return await api.delete(`/products/${productId}`);
};
