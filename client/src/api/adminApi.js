import axiosInstance from "./axiosInstance.js";

export const getAdminStats = () => axiosInstance.get("/admin/stats");

export const getAdminOrders = (params = {}) =>
  axiosInstance.get("/admin/orders", { params });

export const updateAdminOrderStatus = (id, payload) =>
  axiosInstance.patch(`/admin/orders/${id}/status`, payload);

export const createProduct = (formDataOrPayload) =>
  axiosInstance.post("/products", formDataOrPayload);

export const updateProduct = (id, formDataOrPayload) =>
  axiosInstance.put(`/products/${id}`, formDataOrPayload);

export const deleteProduct = (id) => axiosInstance.delete(`/products/${id}`);