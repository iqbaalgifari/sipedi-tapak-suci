import axios from "axios"
import api, { publicClient, refreshClient } from "@/api/api"
import type { AdminTheme } from "@/theme/adminTheme"

export interface AdminThemeResponse {
  theme: AdminTheme
  isCustom: boolean
  updatedAt?: string | null
}

export interface ApiError {
  message: string
  code: string | null
  status: number
}

export interface Profile {
  username: string
  role: string
  image: string | null
  user_image_id: string | null
  email: { email: string } | null
  password_changed_at?: string | null;
}

// Interceptor menolak dengan body JSON backend (kalau ada response), atau AxiosError utuh (kalau jaringan putus)
export const toApiError = (error: unknown, fallback: string): ApiError => {
  if (axios.isAxiosError(error)) {
    return {
      message: error.response?.data?.message ?? error.message ?? fallback,
      code: error.response?.data?.code ?? null,
      status: error.response?.status ?? 0,
    }
  }
  if (typeof error === "object" && error !== null) {
    const e = error as { message?: unknown; code?: unknown; status?: unknown }
    return {
      message: typeof e.message === "string" ? e.message : fallback,
      code: typeof e.code === "string" ? e.code : null,
      status: typeof e.status === "number" ? e.status : 500,
    }
  }
  return { message: fallback, code: null, status: 500 }
}

export class AuthRepository {

  async GoogleAuth(idToken: string) {
  try {
      // Refresh token otomatis tersimpan sebagai cookie httpOnly (sama seperti VerifyOtp)
      const response = await api.post(
        "auth/google",
        { id_token: idToken },
        { headers: { "x-client-platform": "admin" } }
      )
      return response.data   // { data: { access_token, user: { id, username, email, role, ... } } }
    } catch (error) {
      throw toApiError(error, "Login Google gagal")
    }
  }

  async Login(email: string, password: string) {
    try {
      const response = await api.post("auth/login", { email, password })
      return response.data
    } catch (error) {
      throw toApiError(error, "Login gagal")
    }
  }

  async VerifyOtp(email: string, otp: string) {
    try {
      // Refresh token otomatis tersimpan sebagai cookie httpOnly, tidak ada di body
      const response = await api.post("auth/verify-otp", { email, otp })
      return response.data   // { data: { id, username, email, role, accessToken } }
    } catch (error) {
      throw toApiError(error, "Verifikasi OTP gagal")
    }
  }

  async Token() {
    try {
      // Body kosong: refresh token dibaca backend dari cookie
      const response = await refreshClient.post("auth/refresh-token")
      return response.data
    } catch (error) {
      throw toApiError(error, "Sesi berakhir")
    }
  }

  async Logout() {
    try {
      // Backend mencabut refresh token di database dan menghapus cookie
      const response = await api.delete("auth/logout")
      return response.data
    } catch (error) {
      throw toApiError(error, "Logout gagal")
    }
  }

  async ForgotPassword(email: string) {
    try {
      const response = await publicClient.put("auth/forgot-password", { email })
      return response.data
    } catch (error) {
      throw toApiError(error, "Gagal mengirim link reset")
    }
  }

  async ResetPassword(token: string, newPassword: string, confirmPassword: string) {
    try {
      const response = await publicClient.put(
        "auth/reset-password",
        { newPassword, confirmPassword },
        { headers: { Authorization: `Bearer ${token}` } }   // reset token, bukan access token
      )
      return response.data
    } catch (error) {
      throw toApiError(error, "Gagal mengubah password")
    }
  }

  async GetProfile(): Promise<Profile> {
    try {
      const response = await api.get("profile")
      return response.data.data
    } catch (error) {
      throw toApiError(error, "Gagal memuat profil")
    }
  }

    async UpdateProfile(values: { username: string }) {
      try {
        // Email tidak lagi diubah dari sini: lewat alur Change email (OTP)
        const body: Record<string, string> = {}
        if (values.username.trim()) body.username = values.username.trim()

        const response = await api.put("profile", body)
        return response.data
      } catch (error) {
        throw toApiError(error, "Gagal menyimpan profil")
      }
    }

    // Langkah 1: backend mengirim OTP ke email baru
    async RequestChangeEmail(newEmail: string) {
      try {
        const response = await api.post("auth/change-email/request", { newEmail })
        return response.data
      } catch (error) {
        throw toApiError(error, "Gagal mengirim kode verifikasi.")
      }
    }

    // Langkah 2: OTP benar -> email diganti
    async VerifyChangeEmail(newEmail: string, otp: string) {
      try {
        const response = await api.post("auth/change-email/verify", { newEmail, otp })
        return response.data
      } catch (error) {
        throw toApiError(error, "Gagal mengubah email.")
      }
    }

  async UpdateProfileImage(file: File) {
    try {
      const formData = new FormData()
      formData.append("image", file)
      // Content-Type tidak diset manual: browser membuat boundary-nya sendiri
      const response = await api.put("profile/image", formData)
      return response.data
    } catch (error) {
      throw toApiError(error, "Gagal mengunggah foto")
    }
  }

  async DeleteProfileImage() {
    try {
      const response = await api.delete("profile/image")
      return response.data
    } catch (error) {
      throw toApiError(error, "Gagal menghapus foto")
    }
  }

  async ChangePassword(oldPassword: string, newPassword: string) {
    try {
      const response = await api.put("auth/update-password", { oldPassword, newPassword })
      return response.data
    } catch (error) {
      throw toApiError(error, "Gagal mengubah kata sandi.")
    }
  }

  async GetTheme(): Promise<AdminThemeResponse> {
    try {
      const response = await api.get("api/admin/theme")
      return response.data.data
    } catch (error) {
      throw toApiError(error, "Gagal memuat preferensi tema.")
    }
  }

  async UpdateTheme(theme: Partial<AdminTheme>): Promise<AdminThemeResponse> {
    try {
      const response = await api.put("api/admin/theme", { theme })
      return response.data.data
    } catch (error) {
      throw toApiError(error, "Gagal menyimpan preferensi tema.")
    }
  }

  async ResetTheme(): Promise<AdminThemeResponse> {
    try {
      const response = await api.delete("api/admin/theme")
      return response.data.data
    } catch (error) {
      throw toApiError(error, "Gagal mereset preferensi tema.")
    }
  }

}
