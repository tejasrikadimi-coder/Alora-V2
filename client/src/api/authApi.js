import axiosInstance from "./axiosInstance.js";

export const login = (credentials) => axiosInstance.post("/auth/login", credentials);
export const register = (details) => axiosInstance.post("/auth/register", details);
export const googleLogin = (credential) => axiosInstance.post("/auth/google", { credential });
export const getCurrentUser = () => axiosInstance.get("/auth/me");
export const logout = () => axiosInstance.post("/auth/logout");