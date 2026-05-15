import axios, { type AxiosInstance } from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
let _accessToken: string | null = null;

export const setAccessToken = (token: string | null) => {
  _accessToken = token;
};

const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    if (_accessToken && config.headers) {
      config.headers["Authorization"] = `Bearer ${_accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    const isAuthRequest =
      originalRequest.url?.includes("/auth/login") ||
      originalRequest.url?.includes("/auth/refresh");

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isAuthRequest
    ) {
      originalRequest._retry = true;

      try {
        const response = await axios.post(
          `${API_URL}/auth/refresh`,
          {},
          { withCredentials: true },
        );
        const { accessToken } = response.data;

        setAccessToken(accessToken);

        originalRequest.headers["Authorization"] = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        setAccessToken(null);
        window.location.href = "/login";
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  },
);

export const apiService = {
  async getSalt(username: string): Promise<string> {
    const response = await api.post("/auth/login/salt", { username });
    return response.data.salt;
  },

  async register(data: {
    username: string;
    masterSalt: string;
    authHash: string;
    encryptedVaultKey: string;
    vaultKeyIv: string;
  }) {
    return api.post("/auth/register", data);
  },

  async login(username: string, authHash: string) {
    const response = await api.post("/auth/login", { username, authHash });
    const { accessToken } = response.data;
    setAccessToken(accessToken);
    return response.data;
  },

  async logout() {
    await api.post("/auth/logout");
    setAccessToken(null);
  },

  async getVault(): Promise<{
    encryptedVaultKey: string;
    vaultKeyIv: string;
    encryptedData: string;
    dataIv: string;
  }> {
    const response = await api.get("/vault");
    return response.data;
  },

  async updateVault(data: { encryptedData: string; dataIv: string }) {
    return api.post("/vault", data);
  },
};
