import axios from "axios";
import { API_BASE_URL } from "../utils/constants.js";

const AUTH_SKIP_REFRESH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/google",
  "/auth/refresh",
  "/auth/logout",
];

let inMemoryAccessToken = null;
let activeRefreshPromise = null;
let authCallbacks = {
  onRefreshed: null,
  onAuthFailure: null,
};

export function setAccessToken(token) {
  inMemoryAccessToken = token || null;
}

export function getAccessToken() {
  return inMemoryAccessToken;
}

export function registerAuthCallbacks({ onRefreshed, onAuthFailure }) {
  authCallbacks = {
    onRefreshed: onRefreshed || null,
    onAuthFailure: onAuthFailure || null,
  };
}

// Separate Axios client without interceptors so /auth/refresh cannot recurse
const rawClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

export function refreshAccessToken() {
  if (!activeRefreshPromise) {
    activeRefreshPromise = rawClient
      .post("/auth/refresh")
      .then((response) => {
        const data = response.data?.data ?? {};
        const nextToken = data.accessToken || null;
        const nextUser = data.user || null;

        setAccessToken(nextToken);
        authCallbacks.onRefreshed?.({ user: nextUser, accessToken: nextToken });

        return { user: nextUser, accessToken: nextToken };
      })
      .catch((error) => {
        setAccessToken(null);
        authCallbacks.onAuthFailure?.();
        throw error;
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
}

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

axiosInstance.interceptors.request.use((config) => {
  if (inMemoryAccessToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const requestUrl = originalRequest?.url || "";
    const isAuthRoute = AUTH_SKIP_REFRESH_PATHS.some((path) =>
      requestUrl.includes(path)
    );

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthRoute
    ) {
      originalRequest._retry = true;

      try {
        const { accessToken: nextToken } = await refreshAccessToken();
        if (!nextToken) {
          return Promise.reject(error);
        }

        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return axiosInstance(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;