import axiosInstance from "./axiosInstance.js";

export const getProfile = () => axiosInstance.get("/users/profile");
export const updateProfile = (payload) => axiosInstance.patch("/users/profile", payload);

export const getAddresses = () => axiosInstance.get("/addresses");
export const createAddress = (payload) => axiosInstance.post("/addresses", payload);
export const updateAddress = (id, payload) =>
  axiosInstance.put(`/addresses/${encodeURIComponent(id)}`, payload);
export const setDefaultAddress = (id) =>
  axiosInstance.patch(`/addresses/${encodeURIComponent(id)}/default`);
export const deleteAddress = (id) =>
  axiosInstance.delete(`/addresses/${encodeURIComponent(id)}`);