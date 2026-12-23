import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { AuthRepository, type AdminThemeResponse, type ApiError } from "@/repository/AuthRepository";
import {
  applyAdminThemeToDom,
  clearCachedAdminTheme,
  DEFAULT_ADMIN_THEME,
  isDefaultAdminTheme,
  normalizeAdminTheme,
  readCachedAdminTheme,
  writeCachedAdminTheme,
  type AdminTheme,
} from "@/theme/adminTheme";

const authRepo = new AuthRepository();

type ThemeContextValue = {
  theme: AdminTheme;
  savedTheme: AdminTheme;
  isCustom: boolean;
  isPreviewing: boolean;
  isSaving: boolean;
  isLoading: boolean;
  saveError: string | null;
  previewTheme: (next: AdminTheme) => void;
  discardPreview: () => void;
  saveTheme: (next: AdminTheme) => Promise<void>;
  resetTheme: () => Promise<void>;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: DEFAULT_ADMIN_THEME,
  savedTheme: DEFAULT_ADMIN_THEME,
  isCustom: false,
  isPreviewing: false,
  isSaving: false,
  isLoading: false,
  saveError: null,
  previewTheme: () => {},
  discardPreview: () => {},
  saveTheme: async () => {},
  resetTheme: async () => {},
});

export function AdminThemeProvider({ children }: { children: ReactNode }) {
  const userId = useAppSelector((state) => state.auth.user?.id);
  const queryClient = useQueryClient();
  const [previewDraft, setPreviewDraft] = useState<AdminTheme | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Bersihkan preview saat akun berganti atau keluar
  useEffect(() => {
    setPreviewDraft(null);
    setSaveError(null);
  }, [userId]);

  const query = useQuery<AdminThemeResponse, ApiError>({
    queryKey: ["admin-theme", userId],
    queryFn: () => authRepo.GetTheme(),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    initialData: () => {
      const cached = readCachedAdminTheme(userId);
      if (!cached) return undefined;
      return { theme: cached, isCustom: !isDefaultAdminTheme(cached) };
    },
  });

  const savedTheme = useMemo(
    () => normalizeAdminTheme(query.data?.theme ?? readCachedAdminTheme(userId) ?? DEFAULT_ADMIN_THEME),
    [query.data?.theme, userId]
  );

  const activeTheme = previewDraft ?? savedTheme;

  // Sinkronkan cache lokal saat server merespons
  useEffect(() => {
    if (userId && query.data?.theme) {
      writeCachedAdminTheme(userId, query.data.theme);
    }
  }, [userId, query.data]);

  // Terapkan CSS variables ke dokumen secara live
  useEffect(() => {
    if (!userId) {
      applyAdminThemeToDom(DEFAULT_ADMIN_THEME, false);
      return;
    }
    applyAdminThemeToDom(activeTheme, true);
  }, [userId, activeTheme]);

  const updateMutation = useMutation<AdminThemeResponse, ApiError, AdminTheme>({
    mutationFn: (next) => authRepo.UpdateTheme(next),
    onSuccess: (res) => {
      setSaveError(null);
      setPreviewDraft(null);
      if (userId) writeCachedAdminTheme(userId, res.theme);
      queryClient.setQueryData(["admin-theme", userId], res);
    },
    onError: (err) => {
      setSaveError(err.message);
    },
  });

  const resetMutation = useMutation<AdminThemeResponse, ApiError, void>({
    mutationFn: () => authRepo.ResetTheme(),
    onSuccess: (res) => {
      setSaveError(null);
      setPreviewDraft(null);
      if (userId) clearCachedAdminTheme(userId);
      queryClient.setQueryData(["admin-theme", userId], res);
    },
    onError: (err) => {
      setSaveError(err.message);
    },
  });

  const previewTheme = useCallback((next: AdminTheme) => {
    setSaveError(null);
    setPreviewDraft(normalizeAdminTheme(next));
  }, []);

  const discardPreview = useCallback(() => {
    setSaveError(null);
    setPreviewDraft(null);
  }, []);

  const saveTheme = useCallback(
    async (next: AdminTheme) => {
      await updateMutation.mutateAsync(normalizeAdminTheme(next));
    },
    [updateMutation]
  );

  const resetTheme = useCallback(async () => {
    await resetMutation.mutateAsync();
  }, [resetMutation]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme: activeTheme,
      savedTheme,
      isCustom: !isDefaultAdminTheme(activeTheme),
      isPreviewing: previewDraft !== null,
      isSaving: updateMutation.isPending || resetMutation.isPending,
      isLoading: query.isPending,
      saveError,
      previewTheme,
      discardPreview,
      saveTheme,
      resetTheme,
    }),
    [
      activeTheme,
      savedTheme,
      previewDraft,
      updateMutation.isPending,
      resetMutation.isPending,
      query.isPending,
      saveError,
      previewTheme,
      discardPreview,
      saveTheme,
      resetTheme,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAdminTheme() {
  return useContext(ThemeContext);
}
