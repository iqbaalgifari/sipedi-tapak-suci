import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { AuthRepository } from "@/lib/repositories";
import { tokenStore } from "@/lib/tokenStore";

interface AuthUser {
  accessToken: string;
  role: string;
}

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isSuccess: boolean;
  isError: boolean;
  isLoggedIn: boolean;
  isFirstLaunch: boolean;
  message: string;
}

const initialState: AuthState = {
  user: null,
  isLoading: false,
  isSuccess: false,
  isError: false,
  isLoggedIn: false,
  isFirstLaunch: false,
  message: "",
};

export const googleLogin = createAsyncThunk(
  "auth/google",
  async (idToken: string, thunkAPI) => {
    try {
      const response = await new AuthRepository().GoogleAuth(idToken);
      return {
        accessToken: response.data.access_token,
        role: response.data.user.role,
        message: response.message as string,
      };
    } catch (error: unknown) {
      const err = error as { message?: string };
      return thunkAPI.rejectWithValue({
        message: err?.message || "Gagal masuk dengan Google.",
      });
    }
  }
);

export const checkToken = createAsyncThunk("auth/token", async (_, thunkAPI) => {
  try {
    const response = await new AuthRepository().Token();
    return { accessToken: response.data.accessToken as string, role: response.data.role as string };
  } catch (error: unknown) {
    const err = error as { message?: string; status?: number };
    return thunkAPI.rejectWithValue({
      message: err?.message || "Sesi berakhir.",
      status: err?.status || 500,
    });
  }
});

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    logout: (state) => {
      tokenStore.clear();
      state.user = null;
      state.isSuccess = false;
      state.isError = false;
      state.message = "";
      state.isLoggedIn = false;
    },
    resetAuth: (state) => {
      state.isSuccess = false;
      state.isError = false;
      state.message = "";
    },
    setIsFirstLaunch: (state) => {
      state.isFirstLaunch = true;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(googleLogin.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(googleLogin.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isSuccess = true;
        state.isLoggedIn = true;
        state.message = action.payload.message;
        state.user = {
          accessToken: action.payload.accessToken,
          role: action.payload.role,
        };
      })
      .addCase(googleLogin.rejected, (state, action) => {
        state.isLoading = false;
        state.isError = true;
        state.message = (action.payload as { message?: string })?.message ?? "Gagal masuk dengan Google.";
        state.user = null;
      })
      .addCase(checkToken.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(checkToken.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isSuccess = true;
        state.isLoggedIn = true;
        state.user = {
          accessToken: action.payload.accessToken,
          role: action.payload.role,
        };
      })
      .addCase(checkToken.rejected, (state) => {
        tokenStore.clear();
        state.isLoading = false;
        state.isError = true;
        state.message = "";
        state.user = null;
        state.isLoggedIn = false;
      });
  },
});

export const { logout, resetAuth, setIsFirstLaunch } = authSlice.actions;
export default authSlice.reducer;
