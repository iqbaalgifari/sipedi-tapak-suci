import { useEffect, useState } from 'react'
import NetInfo, { useNetInfo } from '@react-native-community/netinfo'

// Jeda sebelum overlay muncul, supaya koneksi yang hanya putus sekejap
// (ganti wifi <-> data, sinyal naik-turun) tidak membuat overlay berkedip.
const OFFLINE_DELAY_MS = 1500

/**
 * Status koneksi internet realtime.
 * - `isConnected === false`        : tidak ada jaringan sama sekali (mode pesawat, wifi/data mati)
 * - `isInternetReachable === false`: tersambung ke wifi/data tapi tidak bisa ke internet
 * - `null` (belum diketahui, mis. saat app baru dibuka) TIDAK dianggap offline.
 * Overlay muncul setelah offline terus-menerus selama OFFLINE_DELAY_MS, dan hilang seketika saat online.
 */
export const useIsOffline = () => {
  const { isConnected, isInternetReachable } = useNetInfo()
  const offlineNow = isConnected === false || isInternetReachable === false
  const [offline, setOffline] = useState(false)

  useEffect(() => {
    if (!offlineNow) {
      setOffline(false)
      return
    }
    const timer = setTimeout(() => setOffline(true), OFFLINE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [offlineNow])

  // Paksa cek ulang sekarang (untuk tombol "Coba lagi")
  const refresh = () => NetInfo.refresh()

  return { offline, refresh }
}