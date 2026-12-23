import { View, Text, TouchableOpacity, ActivityIndicator, useColorScheme } from "react-native"
import React from "react"

type Props = {
  label: string
  onPress: () => void
  disabled?: boolean
  loading?: boolean
}

// Tombol aksi utama yang menempel di bawah layar form
export default function FooterButton({ label, onPress, disabled, loading }: Props) {
  const isDark = useColorScheme() === "dark"
  const inactive = !!disabled && !loading

  return (
    <View className="absolute bottom-0 w-full z-10 bg-white dark:bg-black border-t border-gray-200 dark:border-neutral-800" style={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: 16 }}>
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled || loading}
        activeOpacity={0.85}
        className={inactive ? "bg-gray-200 dark:bg-neutral-800" : "bg-blue-600 dark:bg-white"}
        style={{ height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" }}
      >
        {loading ? (
          <ActivityIndicator color={isDark ? "black" : "white"} />
        ) : (
          <Text
            className={inactive ? "text-gray-400 dark:text-neutral-500" : "text-white dark:text-black"}
            style={{ fontFamily: "Jost-Bold", fontSize: 16 }}
          >
            {label}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  )
}