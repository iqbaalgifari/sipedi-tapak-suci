import { useCallback, useRef } from 'react'
import { AppState } from 'react-native'
import { useFocusEffect } from '@react-navigation/native'
import { MartialArtRepository } from '@/repository/user/MartialArtRepository'

const martialArtRepository = new MartialArtRepository()
const SYNC_INTERVAL_MS = 30_000

/**
 * Stopwatch tersembunyi: menghitung lama user berada di screen latihan.
 * - Jalan saat screen fokus dan app aktif.
 * - Berhenti saat user keluar screen atau app ke background.
 * - Server menyimpan total (akumulasi), jadi saat dilanjut hitungan tidak mulai dari 0.
 * - Yang dikirim ke server hanya selisih (delta) detik.
 */
export const useTrainingStopwatch = (trainingId: string) => {
  const startedAt = useRef<number | null>(null)  // kapan segmen berjalan dimulai
  const pendingMs = useRef(0)                    // sudah dihitung, belum terkirim
  const queue = useRef<Promise<void>>(Promise.resolve())

  const pause = useCallback(() => {
    if (startedAt.current !== null) {
      pendingMs.current += Date.now() - startedAt.current
      startedAt.current = null
    }
  }, [])

  const resume = useCallback(() => {
    if (startedAt.current === null) startedAt.current = Date.now()
  }, [])

  const sendPending = async () => {
    // Masukkan segmen yang sedang berjalan tanpa menghentikannya
    if (startedAt.current !== null) {
      const now = Date.now()
      pendingMs.current += now - startedAt.current
      startedAt.current = now
    }

    const seconds = Math.floor(pendingMs.current / 1000)
    if (seconds <= 0) return

    pendingMs.current -= seconds * 1000
    try {
      await martialArtRepository.SaveTrainingTime(trainingId, seconds)
    } catch {
      pendingMs.current += seconds * 1000 // gagal kirim: simpan lagi, coba di sync berikutnya
    }
  }

  // Antrekan supaya pengiriman berurutan. Aman dipanggil berkali-kali; bisa di-await.
  const flush = useCallback(() => {
    queue.current = queue.current.then(sendPending)
    return queue.current
  }, [trainingId])

  useFocusEffect(
    useCallback(() => {
      resume()
      const interval = setInterval(flush, SYNC_INTERVAL_MS)

      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          resume()
        } else {
          pause()
          flush()
        }
      })

      // Jalan saat screen blur atau unmount (user keluar/back)
      return () => {
        clearInterval(interval)
        sub.remove()
        pause()
        flush()
      }
    }, [flush, pause, resume])
  )

  return { flush }
}