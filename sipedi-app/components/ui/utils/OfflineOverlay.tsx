import { View, Text, TouchableOpacity, StyleSheet, useColorScheme } from 'react-native'
import React from 'react'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { useIsOffline } from '@/hooks/useIsOffline'

/**
 * Overlay layar penuh saat perangkat tidak punya internet.
 * Taruh sekali di root (sesudah Rootstack); hilang sendiri begitu koneksi kembali.
 * Overlay ini menangkap semua sentuhan, jadi screen di bawahnya tidak bisa ditekan.
 */
export default function OfflineOverlay() {
  const { offline, refresh } = useIsOffline()
  const { t } = useTranslation()
  const isDark = useColorScheme() === 'dark'

  if (!offline) return null

  return (
    <View
      accessibilityViewIsModal
      style={[styles.container, { backgroundColor: isDark ? 'rgba(0,0,0,0.95)' : 'rgba(255,255,255,0.97)' }]}
    >
      <View style={[styles.iconWrap, { backgroundColor: isDark ? '#171717' : '#fee2e2' }]}>
        <Ionicons name="cloud-offline-outline" size={44} color="#ef4444" />
      </View>

      <Text style={[styles.title, { color: isDark ? 'white' : 'black' }]}>{t('offline.title')}</Text>
      <Text style={[styles.message, { color: isDark ? '#d4d4d8' : '#6b7280' }]}>{t('offline.message')}</Text>

      <TouchableOpacity
        onPress={() => refresh()}
        activeOpacity={0.85}
        style={[styles.button, { backgroundColor: isDark ? 'white' : '#2563eb' }]}
      >
        <Text style={[styles.buttonText, { color: isDark ? 'black' : 'white' }]}>{t('offline.retry')}</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 999,
    elevation: 999, // Android: zIndex saja kadang tidak cukup
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 14,
  },
  iconWrap: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  title: { fontFamily: 'Jost-Bold', fontSize: 22, textAlign: 'center' },
  message: { fontFamily: 'Jost', fontSize: 15, textAlign: 'center', lineHeight: 22 },
  button: { marginTop: 8, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 100 },
  buttonText: { fontFamily: 'Jost-Bold', fontSize: 15 },
})