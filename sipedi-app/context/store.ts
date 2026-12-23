// context/store.ts — tambah export persistor di sini
import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { persistStore, persistReducer } from "redux-persist";
import AsyncStorage from "@react-native-async-storage/async-storage";
import authReducer from "@/context/features/authSlice";

const rootReducer = combineReducers({
  auth: persistReducer({
    key: "auth",
    storage: AsyncStorage,
    whitelist: ["isFirstLaunch", "isLoggedIn", "user"],
    blacklist: ["isLoading", "isSuccess", "isError", "message"],
  }, authReducer),
});

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ["persist/PERSIST", "persist/REHYDRATE"],
      },
    }),
});

export const persistor = persistStore(store); // ✅ export dari file yang sama

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;