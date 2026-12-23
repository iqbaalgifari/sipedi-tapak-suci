export type AdminTheme = {
  pageBg: string;
  surfaceBg: string;
  sidebarBg: string;
  textPrimary: string;
  textSecondary: string;
  borderColor: string;
  navText: string;
  navHoverBg: string;
  navActiveBg: string;
  navActiveText: string;
  primaryBtnBg: string;
  primaryBtnText: string;
  heroBgFrom: string;
  heroBgTo: string;
  heroText: string;
  accentColor: string;
  chartBarColor: string;
  tandingCardFrom: string;
  tandingCardTo: string;
  seniCardFrom: string;
  seniCardTo: string;
};

export type AdminThemeKey = keyof AdminTheme;

export const DEFAULT_ADMIN_THEME: AdminTheme = {
  pageBg: "#eef2fb",
  surfaceBg: "#ffffff",
  sidebarBg: "#ffffff",
  textPrimary: "#0f172a",
  textSecondary: "#64748b",
  borderColor: "#e2e8f0",
  navText: "#64748b",
  navHoverBg: "#f1f5f9",
  navActiveBg: "#000000",
  navActiveText: "#ffffff",
  primaryBtnBg: "#000000",
  primaryBtnText: "#ffffff",
  heroBgFrom: "#262626",
  heroBgTo: "#000000",
  heroText: "#ffffff",
  accentColor: "#0b75e8",
  chartBarColor: "#171717",
  tandingCardFrom: "#0f766e",
  tandingCardTo: "#042f2e",
  seniCardFrom: "#d97706",
  seniCardTo: "#431407",
};

export type AdminThemePreset = {
  id: string;
  name: string;
  description: string;
  theme: AdminTheme;
};

export const ADMIN_THEME_PRESETS: AdminThemePreset[] = [
  {
    id: "default-bw",
    name: "Hitam Putih (Default)",
    description: "Tampilan bawaan Sipedi Tapak Suci yang bersih dan kontras.",
    theme: { ...DEFAULT_ADMIN_THEME },
  },
  {
    id: "dark-carbon",
    name: "Gelap Karbon",
    description: "Mode gelap nyaman di mata dengan sorotan biru langit.",
    theme: {
      pageBg: "#09090b",
      surfaceBg: "#18181b",
      sidebarBg: "#111114",
      textPrimary: "#f4f4f5",
      textSecondary: "#a1a1aa",
      borderColor: "#27272a",
      navText: "#a1a1aa",
      navHoverBg: "#27272a",
      navActiveBg: "#ffffff",
      navActiveText: "#09090b",
      primaryBtnBg: "#ffffff",
      primaryBtnText: "#09090b",
      heroBgFrom: "#27272a",
      heroBgTo: "#09090b",
      heroText: "#f4f4f5",
      accentColor: "#38bdf8",
      chartBarColor: "#38bdf8",
      tandingCardFrom: "#0f766e",
      tandingCardTo: "#042f2e",
      seniCardFrom: "#b45309",
      seniCardTo: "#451a03",
    },
  },
  {
    id: "tapak-suci-crimson",
    name: "Merah Tapak Suci",
    description: "Nuansa merah khas Tapak Suci dengan aksen kuning keemasan.",
    theme: {
      ...DEFAULT_ADMIN_THEME,
      pageBg: "#fef2f2",
      borderColor: "#fecaca",
      navHoverBg: "#fee2e2",
      navActiveBg: "#b91c1c",
      navActiveText: "#ffffff",
      primaryBtnBg: "#b91c1c",
      primaryBtnText: "#ffffff",
      heroBgFrom: "#991b1b",
      heroBgTo: "#450a0a",
      heroText: "#ffffff",
      accentColor: "#d97706",
      chartBarColor: "#b91c1c",
    },
  },
  {
    id: "emerald-forest",
    name: "Hijau Zamrud",
    description: "Segar dan tenang dengan sentuhan hijau zamrud.",
    theme: {
      ...DEFAULT_ADMIN_THEME,
      pageBg: "#ecfdf5",
      borderColor: "#d1fae5",
      navHoverBg: "#d1fae5",
      navActiveBg: "#065f46",
      navActiveText: "#ffffff",
      primaryBtnBg: "#047857",
      primaryBtnText: "#ffffff",
      heroBgFrom: "#065f46",
      heroBgTo: "#022c22",
      heroText: "#ffffff",
      accentColor: "#059669",
      chartBarColor: "#047857",
    },
  },
  {
    id: "crimson-warrior",
    name: "Merah Marun",
    description: "Berani dan energik dengan aksen merah marun.",
    theme: {
      ...DEFAULT_ADMIN_THEME,
      pageBg: "#fef2f2",
      borderColor: "#fecaca",
      navHoverBg: "#fee2e2",
      navActiveBg: "#991b1b",
      navActiveText: "#ffffff",
      primaryBtnBg: "#991b1b",
      primaryBtnText: "#ffffff",
      heroBgFrom: "#7f1d1d",
      heroBgTo: "#1f0808",
      heroText: "#ffffff",
      accentColor: "#dc2626",
      chartBarColor: "#b91c1c",
    },
  },
  {
    id: "royal-violet",
    name: "Ungu Royal",
    description: "Modern dan tegas dengan navigasi ungu royal.",
    theme: {
      ...DEFAULT_ADMIN_THEME,
      pageBg: "#f5f3ff",
      borderColor: "#ddd6fe",
      navHoverBg: "#ede9fe",
      navActiveBg: "#5b21b6",
      navActiveText: "#ffffff",
      primaryBtnBg: "#6d28d9",
      primaryBtnText: "#ffffff",
      heroBgFrom: "#4c1d95",
      heroBgTo: "#1e1b4b",
      heroText: "#ffffff",
      accentColor: "#7c3aed",
      chartBarColor: "#6d28d9",
    },
  },
];

export type ThemeFieldGroup = {
  id: string;
  title: string;
  description: string;
  fields: { key: AdminThemeKey; label: string; hint: string }[];
};

export const ADMIN_THEME_GROUPS: ThemeFieldGroup[] = [
  {
    id: "layout",
    title: "Latar Belakang & Permukaan",
    description: "Warna latar halaman, kartu konten, tabel, dan garis pembatas.",
    fields: [
      { key: "pageBg", label: "Latar Belakang Halaman", hint: "Area belakang seluruh panel" },
      { key: "surfaceBg", label: "Latar Kartu & Panel", hint: "Kartu, tabel, input, dan modal" },
      { key: "borderColor", label: "Garis & Border", hint: "Garis pemisah tabel & kotak input" },
    ],
  },
  {
    id: "typography",
    title: "Teks & Aksen",
    description: "Warna judul, deskripsi, tautan sorotan, dan fokus input.",
    fields: [
      { key: "textPrimary", label: "Teks Utama", hint: "Judul, nama, angka, & label penting" },
      { key: "textSecondary", label: "Teks Sekunder", hint: "Keterangan, subjudul, & placeholder" },
      { key: "accentColor", label: "Warna Aksen", hint: "Fokus kolom input & sorotan antarmuka" },
    ],
  },
  {
    id: "navigation",
    title: "Sidebar & Navigasi",
    description: "Atur warna panel menu kiri, menu biasa, dan menu yang sedang aktif.",
    fields: [
      { key: "sidebarBg", label: "Background Sidebar & Navbar", hint: "Latar menu kiri & bilah atas" },
      { key: "navText", label: "Teks Navigasi Biasa", hint: "Menu yang sedang tidak aktif" },
      { key: "navHoverBg", label: "Background Navigasi Hover", hint: "Saat kursor di atas menu" },
      { key: "navActiveBg", label: "Background Navigasi Aktif", hint: "Menu halaman yang sedang dibuka" },
      { key: "navActiveText", label: "Teks Navigasi Aktif", hint: "Teks & ikon menu yang aktif" },
    ],
  },
  {
    id: "buttons",
    title: "Tombol & Kontrol Aktif",
    description: "Warna tombol aksi utama, filter aktif, dan nomor halaman aktif.",
    fields: [
      { key: "primaryBtnBg", label: "Background Tombol Utama", hint: "Tombol Simpan, Tambah, Filter aktif" },
      { key: "primaryBtnText", label: "Teks Tombol Utama", hint: "Teks & ikon di dalam tombol utama" },
    ],
  },
  {
    id: "hero",
    title: "Kartu Hero & Ringkasan",
    description: "Kartu utama Dashboard, Detail Hero, Profil, Keamanan, & Konsistensi Latihan.",
    fields: [
      { key: "heroBgFrom", label: "Gradien Atas Hero", hint: "Warna awal kartu hero" },
      { key: "heroBgTo", label: "Gradien Bawah Hero", hint: "Warna akhir kartu hero" },
      { key: "heroText", label: "Teks Kartu Hero", hint: "Warna tulisan di atas kartu hero" },
    ],
  },
  {
    id: "charts",
    title: "Grafik & Kartu Kelas",
    description: "Warna batang grafik waktu latihan serta kartu kelas Tanding dan Seni.",
    fields: [
      { key: "chartBarColor", label: "Batang Grafik Aktif", hint: "Grafik waktu latihan di detail atlet" },
      { key: "tandingCardFrom", label: "Kelas Tanding (Atas)", hint: "Warna atas kartu kelas Tanding" },
      { key: "tandingCardTo", label: "Kelas Tanding (Bawah)", hint: "Warna bawah kartu kelas Tanding" },
      { key: "seniCardFrom", label: "Kelas Seni (Atas)", hint: "Warna atas kartu kelas Seni" },
      { key: "seniCardTo", label: "Kelas Seni (Bawah)", hint: "Warna bawah kartu kelas Seni" },
    ],
  },
];

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function isDarkHex(hex: string): boolean {
  if (!HEX_RE.test(hex)) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  // Relative luminance (WCAG)
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance < 0.45;
}

export function normalizeAdminTheme(input?: Partial<AdminTheme> | null): AdminTheme {
  const result: AdminTheme = { ...DEFAULT_ADMIN_THEME };
  if (!input || typeof input !== "object") return result;

  (Object.keys(DEFAULT_ADMIN_THEME) as AdminThemeKey[]).forEach((key) => {
    const val = input[key];
    if (typeof val === "string" && HEX_RE.test(val.trim())) {
      result[key] = val.trim().toLowerCase();
    }
  });
  return result;
}

export function isDefaultAdminTheme(theme: AdminTheme): boolean {
  return (Object.keys(DEFAULT_ADMIN_THEME) as AdminThemeKey[]).every(
    (key) => theme[key].toLowerCase() === DEFAULT_ADMIN_THEME[key].toLowerCase()
  );
}

const CSS_VAR_BY_KEY: Record<AdminThemeKey, string> = {
  pageBg: "--admin-page-bg",
  surfaceBg: "--admin-surface-bg",
  sidebarBg: "--admin-sidebar-bg",
  textPrimary: "--admin-text-primary",
  textSecondary: "--admin-text-secondary",
  borderColor: "--admin-border",
  navText: "--admin-nav-text",
  navHoverBg: "--admin-nav-hover-bg",
  navActiveBg: "--admin-nav-active-bg",
  navActiveText: "--admin-nav-active-text",
  primaryBtnBg: "--admin-btn-bg",
  primaryBtnText: "--admin-btn-text",
  heroBgFrom: "--admin-hero-from",
  heroBgTo: "--admin-hero-to",
  heroText: "--admin-hero-text",
  accentColor: "--admin-accent",
  chartBarColor: "--admin-chart-bar",
  tandingCardFrom: "--admin-tanding-from",
  tandingCardTo: "--admin-tanding-to",
  seniCardFrom: "--admin-seni-from",
  seniCardTo: "--admin-seni-to",
};

export function applyAdminThemeToDom(theme: AdminTheme, active = true) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const normalized = normalizeAdminTheme(theme);

  if (!active) {
    root.removeAttribute("data-admin-customized");
    root.removeAttribute("data-admin-dark");
    root.style.removeProperty("color-scheme");
    Object.values(CSS_VAR_BY_KEY).forEach((varName) => root.style.removeProperty(varName));
    return;
  }

  (Object.keys(CSS_VAR_BY_KEY) as AdminThemeKey[]).forEach((key) => {
    root.style.setProperty(CSS_VAR_BY_KEY[key], normalized[key]);
  });

  const customized = !isDefaultAdminTheme(normalized);
  const darkSurface = isDarkHex(normalized.surfaceBg) || isDarkHex(normalized.pageBg);
  root.setAttribute("data-admin-customized", customized ? "true" : "false");
  root.setAttribute("data-admin-dark", darkSurface ? "true" : "false");
  root.style.colorScheme = darkSurface ? "dark" : "light";
}

const STORAGE_PREFIX = "tapak_suci_admin_theme:";

export function readCachedAdminTheme(userId?: string | null): AdminTheme | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${userId}`);
    if (!raw) return null;
    return normalizeAdminTheme(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeCachedAdminTheme(userId: string | null | undefined, theme: AdminTheme) {
  if (!userId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${userId}`, JSON.stringify(normalizeAdminTheme(theme)));
  } catch {}
}

export function clearCachedAdminTheme(userId?: string | null) {
  if (!userId || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${userId}`);
  } catch {}
}
