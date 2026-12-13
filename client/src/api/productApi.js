import axiosInstance from "./axiosInstance.js";

export const getProducts = (params) => axiosInstance.get("/products", { params });
export const getProduct = (slugOrId) =>
  axiosInstance.get(`/products/${encodeURIComponent(slugOrId)}`);
export const submitProductReview = (productId, payload) =>
  axiosInstance.post(`/products/${encodeURIComponent(productId)}/reviews`, payload);

function cleanParams(params = {}) {
  const cleaned = {};

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (key === "category" && String(value).toLowerCase() === "all") return;
    cleaned[key] = value;
  });

  return cleaned;
}

export const getProducts = (params = {}, options = {}) =>
  axiosInstance.get("/products", {
    params: cleanParams(params),
    signal: options.signal,
  });

export const getProduct = (slugOrId, options = {}) =>
  axiosInstance.get(`/products/${slugOrId}`, {
    signal: options.signal,
  });

