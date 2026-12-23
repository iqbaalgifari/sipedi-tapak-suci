import { View, Text, TextInput, TouchableOpacity, TextInputProps, useColorScheme } from "react-native"
import React, { useState } from "react"
import { Ionicons } from "@expo/vector-icons"

type Props = Omit<TextInputProps, "style" | "secureTextEntry"> & {
  label: string
  icon: keyof typeof Ionicons.glyphMap
  error?: string | null
  password?: boolean // tampilkan tombol mata untuk lihat/sembunyikan
}

export default function FormField({ label, icon, error, password, ...inputProps }: Props) {
  const isDark = useColorScheme() === "dark"
  const [focused, setFocused] = useState(false)
  const [visible, setVisible] = useState(false)

  const borderColor = error ? "#ef4444" : focused ? (isDark ? "#ffffff" : "#2563eb") : "transparent"
  const muted = isDark ? "#a1a1aa" : "#6b7280"

  return (
    <View style={{ gap: 8 }}>
      <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>{label}</Text>

      <View
        className="flex-row items-center bg-gray-100 dark:bg-neutral-900"
        style={{ height: 54, borderRadius: 16, paddingHorizontal: 14, gap: 10, borderWidth: 1.5, borderColor }}
      >
        <Ionicons name={icon} size={20} color={focused ? (isDark ? "#ffffff" : "#2563eb") : muted} />
        <TextInput
          {...inputProps}
          secureTextEntry={password && !visible}
          onFocus={(e) => { setFocused(true); inputProps.onFocus?.(e) }}
          onBlur={(e) => { setFocused(false); inputProps.onBlur?.(e) }}
          placeholderTextColor="#9ca3af"
          className="flex-1 text-black dark:text-white"
          style={{ fontFamily: "Jost", fontSize: 16, paddingVertical: 0 }}
        />
        {password ? (
          <TouchableOpacity onPress={() => setVisible(!visible)} hitSlop={10} accessibilityLabel={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}>
            <Ionicons name={visible ? "eye-outline" : "eye-off-outline"} size={20} color={muted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {error ? (
        <View className="flex-row items-center" style={{ gap: 6 }}>
          <Ionicons name="alert-circle" size={14} color="#ef4444" />
          <Text style={{ fontFamily: "Jost", fontSize: 13, color: "#ef4444", flex: 1 }}>{error}</Text>
        </View>
      ) : null}
    </View>
  )
}