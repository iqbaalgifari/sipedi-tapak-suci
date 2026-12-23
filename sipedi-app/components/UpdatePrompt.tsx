import { useEffect, useRef, useState } from "react"
import { ActivityIndicator, AppState, StyleSheet, Text, TouchableOpacity, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { useTranslation } from "react-i18next"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import * as Updates from "expo-updates"
import { useNavigationContainerRef } from "expo-router"

// Pasang SEKALI di app/_layout.tsx, tepat setelah <OfflineOverlay />, di dalam blok yang sama.
// Banner di bagian atas layar, tampil untuk semua pengguna (login maupun belum).
// Wrapper memakai pointerEvents="box-none", jadi hanya banner yang menangkap sentuhan.

// Layar yang tidak boleh diinterupsi. Nama harus sama dengan name di <Stack.Screen> pada Rootstack.
const BLOCKED_ROUTES = ["start-training"]

// Jarak minimum antar pengecekan saat aplikasi kembali dari background.
const MIN_CHECK_INTERVAL_MS = 10 * 60 * 1000

// Kalau restart tidak terjadi dalam waktu ini, anggap gagal dan beri tahu pengguna.
const RELOAD_TIMEOUT_MS = 6000

export default function UpdatePrompt() {
    const { t } = useTranslation()
    const insets = useSafeAreaInsets()
    const navRef = useNavigationContainerRef()

    // isUpdatePending = update sudah terunduh dan siap dipakai lewat reloadAsync()
    const { isUpdatePending } = Updates.useUpdates()

    const [routeName, setRouteName] = useState<string | undefined>()
    const [dismissed, setDismissed] = useState(false)
    const [applying, setApplying] = useState(false)
    const [failed, setFailed] = useState(false)

    const lastCheck = useRef(0)
    const checking = useRef(false)

    // Pantau layar yang sedang aktif
    useEffect(() => {
        const sync = () => setRouteName(navRef.isReady() ? navRef.getCurrentRoute()?.name : undefined)
        sync()
        return navRef.addListener("state", sync)
    }, [navRef])

    // Cek + unduh update saat aplikasi dibuka dan setiap kembali ke foreground
    useEffect(() => {
        const check = async () => {
            if (__DEV__ || !Updates.isEnabled || checking.current) return
            if (Date.now() - lastCheck.current < MIN_CHECK_INTERVAL_MS) return

            checking.current = true
            lastCheck.current = Date.now()
            try {
                const result = await Updates.checkForUpdateAsync()
                if (result.isAvailable) await Updates.fetchUpdateAsync()
            } catch {
                // Offline atau server tidak terjangkau: abaikan, dicoba lagi nanti
            } finally {
                checking.current = false
            }
        }

        check()
        const sub = AppState.addEventListener("change", (state) => {
            if (state === "active") check()
        })
        return () => sub.remove()
    }, [])

    const blocked = routeName !== undefined && BLOCKED_ROUTES.includes(routeName)
    const visible = isUpdatePending && !dismissed && !blocked

    const apply = async () => {
        if (applying) return
        setApplying(true)
        setFailed(false)

        // Kalau reloadAsync tidak melempar error tapi aplikasi juga tidak restart, spinner tidak boleh menggantung
        const timer = setTimeout(() => {
            setApplying(false)
            setFailed(true)
        }, RELOAD_TIMEOUT_MS)

        try {
            await Updates.reloadAsync()
        } catch (error) {
            clearTimeout(timer)
            console.warn("[UpdatePrompt] reloadAsync gagal:", error)
            setApplying(false)
            setFailed(true)
        }
    }

    if (!visible) return null

    return (
        <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]}>
            <View
                style={{
                    marginTop: insets.top + 8,
                    marginHorizontal: 12,
                    paddingVertical: 12,
                    paddingLeft: 14,
                    paddingRight: 8,
                    borderRadius: 16,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    backgroundColor: "#2563eb",
                    elevation: 6,
                    shadowColor: "#000",
                    shadowOpacity: 0.25,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 3 },
                }}
            >
                <Ionicons name="cloud-download-outline" size={24} color="#ffffff" />

                <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: "Jost-Bold", fontSize: 15, color: "#ffffff" }}>{t("app_update.title")}</Text>
                    <Text style={{ fontFamily: "Jost", fontSize: 13, color: "#dbeafe" }}>
                        {failed
                            ? t("app_update.restart_failed", "Gagal memulai ulang. Tutup lalu buka kembali aplikasi.")
                            : t("app_update.message")}
                    </Text>
                </View>

                <TouchableOpacity
                    onPress={apply}
                    disabled={applying}
                    activeOpacity={0.85}
                    style={{ height: 38, minWidth: 92, paddingHorizontal: 14, borderRadius: 19, backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" }}
                >
                    {applying ? (
                        <ActivityIndicator color="#2563eb" />
                    ) : (
                        <Text style={{ fontFamily: "Jost-Bold", fontSize: 14, color: "#2563eb" }}>{t("app_update.restart")}</Text>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={() => setDismissed(true)}
                    disabled={applying}
                    hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                    accessibilityLabel={t("app_update.later", "Nanti")}
                    style={{ padding: 4 }}
                >
                    <Ionicons name="close" size={20} color="#ffffff" />
                </TouchableOpacity>
            </View>
        </View>
    )
}