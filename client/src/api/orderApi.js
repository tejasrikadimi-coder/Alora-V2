import axiosInstance from "./axiosInstance.js";

export const getOrders = () => axiosInstance.get("/orders");
export const getMyOrders = () => axiosInstance.get("/orders/my");
export const createOrder = (order) => axiosInstance.post("/orders", order);
export const getOrder = (id) => axiosInstance.get(`/orders/${id}`);
export const cancelOrder = (id, reason = "") =>
  axiosInstance.patch(`/orders/${id}/cancel`, reason ? { reason } : {});

export const createRazorpayOrder = (payload) =>
  axiosInstance.post("/payments/razorpay/order", payload);

export const verifyRazorpayPayment = (payload) =>
  axiosInstance.post("/payments/razorpay/verify", payload);