import axios, { type InternalAxiosRequestConfig } from "axios"
import { jwtDecode } from "jwt-decode"

type ApiAuthHandlers = {
  getAccessToken: () => string | undefined
  refreshAccessToken: () => Promise<string>   // return accessToken baru
  logoutLocal: () => void                     // hanya bersihkan state Redux
}

let handlers: ApiAuthHandlers | null = null
export const setApiAuthHandlers = (h: ApiAuthHandlers) => {
  handlers = h
}

const baseURL = import.meta.env.VITE_API_URL
const headers = { "x-client-platform": "admin" }

// Instance polos untuk refresh, supaya tidak masuk interceptor (menghindari perulangan)
export const refreshClient = axios.create({ baseURL, headers, withCredentials: true })
export const publicClient = axios.create({ baseURL, headers })

const api = axios.create({ baseURL, headers, withCredentials: true })

const isTokenExpired = (accessToken: string) => {
  try {
    const { exp } = jwtDecode(accessToken)
    if (!exp) return true
    return Date.now() >= exp * 1000 - 5000
  } catch {
    return true
  }
}

// Kalau banyak request butuh refresh bersamaan, cukup satu panggilan ke server
let refreshPromise: Promise<string> | null = null
const refreshOnce = () => {
  refreshPromise ??= handlers!.refreshAccessToken().finally(() => {
    refreshPromise = null
  })
  return refreshPromise
}

api.interceptors.request.use(async (config) => {
  let accessToken = handlers?.getAccessToken()

  if (accessToken && isTokenExpired(accessToken)) {
    try {
      accessToken = await refreshOnce()
    } catch (error) {
      handlers?.logoutLocal()
      return Promise.reject(error)
    }
  }

  // Login dan verify-otp belum punya token: jangan kirim "Bearer undefined"
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean }

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config as RetryConfig | undefined
    const code = error.response?.data?.code

    // Access token kedaluwarsa: refresh, lalu ulangi request sekali
    if (code === "ACCESS_TOKEN_EXPIRED" && original && !original._retry) {
      original._retry = true
      try {
        const newToken = await refreshOnce()
        original.headers.Authorization = `Bearer ${newToken}`
        return api(original)
      } catch (refreshError) {
        handlers?.logoutLocal()
        return Promise.reject(refreshError)
      }
    }

    // Token palsu/hilang atau refresh token tidak berlaku: sesi berakhir
    if (
      code === "ACCESS_TOKEN_INVALID" ||
      code === "ACCESS_TOKEN_MISSING" ||
      code === "REFRESH_TOKEN_INVALID" ||
      code === "REFRESH_TOKEN_MISSING"
    ) {
      handlers?.logoutLocal()
    }

    return Promise.reject(error?.response?.data || error)
  }
)

export default api