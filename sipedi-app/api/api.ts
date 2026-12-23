import axios, { InternalAxiosRequestConfig } from "axios";
import { jwtDecode } from "jwt-decode";

type ApiAuthHandlers = {
  getAccessToken: () => string | undefined;
  refreshAccessToken: () => Promise<string>; // return accessToken baru
  logoutLocal: () => void;                   // hanya bersihkan state Redux
  logoutRemote: () => Promise<void>;         // logout ke server + bersihkan state
};

let handlers: ApiAuthHandlers | null = null;
export const setApiAuthHandlers = (h: ApiAuthHandlers) => {
  handlers = h;
};

const api = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  headers: { "x-client-platform": "app" },
});

const isTokenExpired = (accessToken: string) => {
  try {
    const { exp } = jwtDecode(accessToken);
    if (!exp) return true;
    return Date.now() >= exp * 1000 - 5000;
  } catch {
    return true;
  }
};

// Kalau banyak request butuh refresh bersamaan, cukup satu panggilan ke server
let refreshPromise: Promise<string> | null = null;
const refreshOnce = () => {
  if (!refreshPromise) {
    refreshPromise = handlers!
      .refreshAccessToken()
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

api.interceptors.request.use(
  async (config) => {
    let accessToken = handlers?.getAccessToken();

    if (accessToken && isTokenExpired(accessToken)) {
      try {
        accessToken = await refreshOnce();
      } catch (error: any) {
        if (error?.status === 401 || error?.status === 403) {
          handlers?.logoutLocal();
        }
        return Promise.reject(error);
      }
    }

    // Login, forgot password, dll. tidak punya token: jangan kirim "Bearer undefined"
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config as RetryConfig | undefined;
    const code = error.response?.data?.code;
    console.log("API error:", error.code, error.message, error.response?.status, error.config?.method, error.config?.url)

    // Access token kedaluwarsa (mis. jam HP tidak akurat): refresh, lalu ulangi request sekali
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

    // Token palsu/hilang, akun nonaktif, atau refresh token tidak berlaku: sesi berakhir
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