import axiosInstance from "./axiosInstance.js";

export const getProducts = (params) => axiosInstance.get("/products", { params });
export const getProduct = (id) => axiosInstance.get(`/products/${id}`);
