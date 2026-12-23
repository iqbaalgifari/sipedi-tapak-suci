import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { AuthRepository } from "@/repository/auth/AuthRepository";
import { signInWithGoogle } from "@/utils/GoogleSignIn";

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
  message: any;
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

export const googleLogin = createAsyncThunk("auth/google", async (_, thunkAPI) => {
  try {
    const idToken = await signInWithGoogle();

    if (!idToken) {
      return thunkAPI.rejectWithValue({ cancelled: true, message: "" });
    }

    const authRepo = new AuthRepository();
    const response = await authRepo.GoogleAuth(idToken);

    return {
      accessToken: response.data.access_token,
      role: response.data.user.role,
      message: response.message,
    };
  } catch (error: any) {
    return thunkAPI.rejectWithValue({
      message: error?.message || "Gagal masuk dengan Google.",
      errors: error?.errors || null,
    });
  }
});

export const checkToken = createAsyncThunk("auth/token", async (_, thunkAPI) => {
  try {
    const authRepo = new AuthRepository();
    const response = await authRepo.Token();
    return { accessToken: response.data.accessToken, role: response.data.role };
  } catch (error: any) {
    return thunkAPI.rejectWithValue({
      message: error?.message || "Sesi berakhir.",
      errors: error?.errors || null,
      status: error?.status || 500,
    });
  }
});

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    logout: (state) => {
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
        const payload: any = action.payload;
        if (payload?.cancelled) return;
        state.isError = true;
        state.message = payload?.message ?? "Gagal masuk dengan Google.";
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
