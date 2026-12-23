import { setApiAuthHandlers } from "@/api/api";
import { store } from "@/context/store";
import { checkToken, logout } from "@/context/features/authSlice";
import { AuthRepository } from "@/repository/auth/AuthRepository";
import * as SecureStore from "expo-secure-store";

setApiAuthHandlers({
  getAccessToken: () => store.getState().auth.user?.accessToken,

  refreshAccessToken: async () => {
    const response = await store.dispatch(checkToken()).unwrap();
    return response.accessToken;
  },

  logoutLocal: () => {
    SecureStore.deleteItemAsync("token").catch(() => {});
    store.dispatch(logout());
  },

  logoutRemote: async () => {
    try {
      await new AuthRepository().Logout();
    } catch (e) {
      console.error("Logout API error:", e);
    } finally {
      store.dispatch(logout());
    }
  },
});