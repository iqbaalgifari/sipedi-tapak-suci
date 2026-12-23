import { setApiAuthHandlers } from "@/lib/api";
import { store } from "@/store/store";
import { checkToken, logout } from "@/store/authSlice";
import { tokenStore } from "@/lib/tokenStore";

let ready = false;

export const setupApi = () => {
  if (ready || typeof window === "undefined") return;
  ready = true;
  setApiAuthHandlers({
    getAccessToken: () => store.getState().auth.user?.accessToken,
    refreshAccessToken: async () => {
      const response = await store.dispatch(checkToken()).unwrap();
      return response.accessToken;
    },
    logoutLocal: () => {
      tokenStore.clear();
      store.dispatch(logout());
    },
  });
};
