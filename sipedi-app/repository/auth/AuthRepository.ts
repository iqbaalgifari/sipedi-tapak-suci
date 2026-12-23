import api from "@/api/api";
import axios from "axios";
import * as SecureStore from "expo-secure-store";

const apiUrl = process.env.EXPO_PUBLIC_API_URL;

export class AuthRepository {
  async GoogleAuth(idToken: string): Promise<any> {
    try {
      const response = await axios.post(
        `${apiUrl}auth/google`,
        { id_token: idToken },
        { headers: { "x-client-platform": "app" } }
      );

      if (response.status === 200 || response.status === 201) {
        await SecureStore.setItemAsync("token", response.data.data.refresh_token);
        console.log('====================================');
        console.log(response.data);
        console.log('====================================');
        return response.data;
      }
      return [];
    } catch (error: unknown) {
      console.log('====================================');
      console.log(error);
      console.log('====================================');
      if (axios.isAxiosError(error)) {
        const msg = error.response?.data?.message || "Gagal masuk dengan Google.";
        console.log('====================================');
        console.log(msg);
        console.log('====================================');
        throw {
          message: msg,
          errors: error.response?.data?.errors || null,
          status: error.response?.status || 500,
        };
      }
      throw {
        message: "Terjadi kesalahan tak terduga.",
        errors: null,
        status: 500,
      };
    }
  }

  async Logout(): Promise<any> {
    try {
      const response = await api.delete(`auth/logout`);
      if (response.status === 201) {
        await SecureStore.deleteItemAsync("token");
        return response.data;
      }
      return [];
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw error.response?.data?.message || "Gagal keluar dari akun.";
      }
      throw "Terjadi kesalahan saat keluar.";
    }
  }

  async Token(): Promise<any> {
    const token = await SecureStore.getItemAsync("token");
    try {
      const response = await axios.post(
        `${apiUrl}auth/refresh-token`,
        { refreshToken: token },
        { headers: { "x-client-platform": "app" } }
      );
      if (response.status === 200) {
        return response.data;
      }
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw {
          message: error.response?.data?.message || "Sesi berakhir. Silakan masuk lagi.",
          errors: error.response?.data?.errors || null,
          status: error.response?.status || 500,
        };
      }
      throw {
        message: "Terjadi kesalahan tak terduga.",
        errors: null,
        status: 500,
      };
    }
  }

  async GetProfile(): Promise<any> {
    try {
      const response = await api.get(`profile`);
      if (response.status === 200) {
        return response.data;
      }
      return [];
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw error.response?.data?.message || "Gagal memuat profil.";
      }
      throw (error as any)?.message || "Gagal memuat profil.";
    }
  }

  async UpdateImage(formData: FormData): Promise<any> {
    try {
      const response = await api.put(`profile/image`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (response.status === 200) {
        return response.data;
      }
      return [];
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw error.response?.data?.message || "Gagal memperbarui foto profil.";
      }
      throw (error as any)?.message || "Gagal memperbarui foto profil.";
    }
  }

  async DeleteImage(): Promise<any> {
    try {
      const response = await api.delete(`profile/image`);
      if (response.status === 200) {
        return response.data;
      }
      return [];
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw error.response?.data?.message || "Gagal menghapus foto profil.";
      }
      throw (error as any)?.message || "Gagal menghapus foto profil.";
    }
  }

  async UpdateUserProfile(formData: FormData): Promise<any> {
    try {
      const response = await api.put(`profile`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      if (response.status === 200) {
        return response.data;
      }
      return [];
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw error.response?.data?.message || "Gagal memperbarui profil.";
      }
      throw (error as any)?.message || "Gagal memperbarui profil.";
    }
  }
}
