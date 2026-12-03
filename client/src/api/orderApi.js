import axiosInstance from "./axiosInstance.js";

export const getOrders = () => axiosInstance.get("/orders");
export const createOrder = (order) => axiosInstance.post("/orders", order);
export const getOrder = (id) => axiosInstance.get(`/orders/${id}`);
