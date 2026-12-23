import { View, Text, useColorScheme } from "react-native"
import React from "react"
import { Ionicons } from "@expo/vector-icons"

type Props = {
  label: string
  icon: keyof typeof Ionicons.glyphMap
  value: string
}

export default function ReadOnlyField({ label, icon, value }: Props) {
  const isDark = useColorScheme() === "dark"

  return (
    <View style={{ gap: 8 }}>
      <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
        {label}
      </Text>
      <View
        accessibilityState={{ disabled: true }}
        className="flex-row items-center bg-gray-100 dark:bg-neutral-900"
        style={{ height: 52, borderRadius: 14, paddingHorizontal: 14, gap: 10, opacity: 0.7 }}
      >
        <Ionicons name={icon} size={20} color={isDark ? "#a1a1aa" : "#6b7280"} />
        <Text numberOfLines={1} className="flex-1 text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 15 }}>
          {value}
        </Text>
      </View>
    </View>
  )
}