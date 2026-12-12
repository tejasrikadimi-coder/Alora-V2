import axiosInstance from "./axiosInstance.js";

export const getProducts = (params) => axiosInstance.get("/products", { params });
export const getProduct = (slugOrId) =>
  axiosInstance.get(`/products/${encodeURIComponent(slugOrId)}`);
export const submitProductReview = (productId, payload) =>
  axiosInstance.post(`/products/${encodeURIComponent(productId)}/reviews`, payload);