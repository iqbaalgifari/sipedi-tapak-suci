import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit"
import { queryClient } from "@/api/queryClient"
import { AuthRepository, type ApiError } from "@/repository/AuthRepository"

export interface AuthUser {
  id: string
  username: string
  email: string
  role: string
  accessToken: string
}

interface AuthState {
  user: AuthUser | null
  isInitialized: boolean   // pengecekan sesi saat pertama dibuka sudah selesai
  isLoading: boolean
  isError: boolean
  message: string
}

const initialState: AuthState = {
  user: null,
  isInitialized: false,
  isLoading: false,
  isError: false,
  message: "",
}

const authRepo = new AuthRepository()
type ThunkConfig = { rejectValue: ApiError }

export const googleLogin = createAsyncThunk<AuthUser, string, ThunkConfig>(
  "auth/google",
  async (idToken, { rejectWithValue }) => {
    try {
      const response = await authRepo.GoogleAuth(idToken)
      const { access_token, user } = response.data
      queryClient.clear()
      return {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        accessToken: access_token,
      } as AuthUser
    } catch (error) {
      return rejectWithValue(error as ApiError)
    }
  }
)

export const login = createAsyncThunk<{ message: string }, { email: string; password: string }, ThunkConfig>(
  "auth/login",
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const response = await authRepo.Login(email, password)
      return { message: response.message }
    } catch (error) {
      return rejectWithValue(error as ApiError)
    }
  }
)

export const verifyOtp = createAsyncThunk<AuthUser, { email: string; otp: string }, ThunkConfig>(
  "auth/verify-otp",
  async ({ email, otp }, { rejectWithValue }) => {
    try {
      const response = await authRepo.VerifyOtp(email, otp)
      queryClient.clear()
      return response.data as AuthUser
    } catch (error) {
      return rejectWithValue(error as ApiError)
    }
  }
)

// Dipanggil sekali saat halaman dibuka: minta access token baru lewat cookie
export const checkToken = createAsyncThunk<AuthUser, void, ThunkConfig>(
  "auth/token",
  async (_, { rejectWithValue }) => {
    try {
      const response = await authRepo.Token()
      return response.data as AuthUser
    } catch (error) {
      return rejectWithValue(error as ApiError)
    }
  }
)

// Tidak pernah gagal: kalau server tidak terjangkau, sesi lokal tetap dibersihkan
export const logoutAdmin = createAsyncThunk("auth/logout", async () => {
  try {
    await authRepo.Logout()
  } catch (error) {
    console.error("Logout API error:", error)
  } finally {
    queryClient.clear()
  }
})

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    logout: (state) => {
      state.user = null
      state.isLoading = false
      state.isError = false
      state.message = ""
    },
    resetAuth: (state) => {
      state.isError = false
      state.message = ""
    },
    // Dipakai refresh otomatis, tidak mengubah isLoading
    setAccessToken: (state, action: PayloadAction<string>) => {
      if (state.user) state.user.accessToken = action.payload
    },
  },
  extraReducers: (builder) => {
    builder

      // GOOGLE LOGIN
      .addCase(googleLogin.pending, (state) => {
        state.isLoading = true
        state.isError = false
        state.message = ""
      })
      .addCase(googleLogin.fulfilled, (state, action) => {
        state.isLoading = false
        state.isInitialized = true   // supaya ProtectedRoute tidak refresh lagi setelah login
        state.user = action.payload
      })
      .addCase(googleLogin.rejected, (state, action) => {
        state.isLoading = false
        state.isError = true
        state.message = action.payload?.message ?? action.error.message ?? ""
        state.user = null
      })

      // LOGIN
      .addCase(login.pending, (state) => {
        state.isLoading = true
        state.isError = false
        state.message = ""
      })
      .addCase(login.fulfilled, (state, action) => {
        state.isLoading = false
        state.message = action.payload.message
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoading = false
        state.isError = true
        state.message = action.payload?.message ?? action.error.message ?? ""
      })

      // VERIFY OTP
      .addCase(verifyOtp.pending, (state) => {
        state.isLoading = true
        state.isError = false
      })
      .addCase(verifyOtp.fulfilled, (state, action) => {
        state.isLoading = false
        state.isInitialized = true   // supaya ProtectedRoute tidak refresh lagi setelah login
        state.user = action.payload
      })
      .addCase(verifyOtp.rejected, (state, action) => {
        state.isLoading = false
        state.isError = true
        state.message = action.payload?.message ?? action.error.message ?? ""
        state.user = null
      })

      // CHECK TOKEN
      .addCase(checkToken.fulfilled, (state, action) => {
        state.isInitialized = true
        state.user = action.payload
      })
      .addCase(checkToken.rejected, (state) => {
        state.isInitialized = true
        state.user = null
      })

      // LOGOUT
      .addCase(logoutAdmin.fulfilled, (state) => {
        state.user = null
        state.isLoading = false
        state.isError = false
        state.message = ""
      })
  },
})

export const { logout, resetAuth, setAccessToken } = authSlice.actions
export default authSlice.reducer