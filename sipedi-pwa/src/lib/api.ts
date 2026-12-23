import axios, { InternalAxiosRequestConfig } from "axios";
import { jwtDecode } from "jwt-decode";

type ApiAuthHandlers = {
  getAccessToken: () => string | undefined;
  refreshAccessToken: () => Promise<string>;
  logoutLocal: () => void;
};

let handlers: ApiAuthHandlers | null = null;

export const setApiAuthHandlers = (next: ApiAuthHandlers) => {
  handlers = next;
};

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  headers: { "x-client-platform": "app" },
});

const isTokenExpired = (accessToken: string) => {
  try {
    const { exp } = jwtDecode<{ exp?: number }>(accessToken);
    if (!exp) return true;
    return Date.now() >= exp * 1000 - 5000;
  } catch {
    return true;
  }
};

let refreshPromise: Promise<string> | null = null;
const refreshOnce = () => {
  if (!refreshPromise) {
    refreshPromise = handlers!.refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

api.interceptors.request.use(async (config) => {
  let accessToken = handlers?.getAccessToken();
  if (accessToken && isTokenExpired(accessToken)) {
    try {
      accessToken = await refreshOnce();
    } catch (error: unknown) {
      const status = (error as { status?: number })?.status;
      if (status === 401 || status === 403) handlers?.logoutLocal();
      return Promise.reject(error);
    }
  }
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config as RetryConfig | undefined;
    const code = error.response?.data?.code;

    if (code === "ACCESS_TOKEN_EXPIRED" && original && !original._retry) {
      original._retry = true;
      try {
        const newToken = await refreshOnce();
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshError) {
        handlers?.logoutLocal();
        return Promise.reject(refreshError);
      }
    }

    if (
      code === "ACCESS_TOKEN_INVALID" ||
      code === "ACCESS_TOKEN_MISSING" ||
      code === "REFRESH_TOKEN_INVALID" ||
      code === "REFRESH_TOKEN_MISSING" ||
      code === "ACCOUNT_INACTIVE"
    ) {
      handlers?.logoutLocal();
    }

    return Promise.reject(error?.response?.data || error);
  }
);

export default api;
export const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
