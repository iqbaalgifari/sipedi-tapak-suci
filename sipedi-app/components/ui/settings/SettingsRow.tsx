import { View, Text, TouchableOpacity, Switch, useColorScheme } from "react-native"
import React from "react"
import { Ionicons } from "@expo/vector-icons"

type RowProps = {
  icon: keyof typeof Ionicons.glyphMap
  title: string
  subtitle?: string
  danger?: boolean
  onPress: () => void
}

export function SettingsRow({ icon, title, subtitle, danger, onPress }: RowProps) {
  const isDark = useColorScheme() === "dark"
  const iconColor = danger ? "#ef4444" : isDark ? "#ffffff" : "#000000"

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={title}
      className="flex-row items-center"
      style={{ minHeight: 60, paddingHorizontal: 12, paddingVertical: 10, gap: 12 }}
    >
      <View className="bg-white dark:bg-black items-center justify-center" style={{ width: 36, height: 36, borderRadius: 12 }}>
        <Ionicons name={icon} size={20} color={iconColor} />
      </View>

      <View style={{ flex: 1 }}>
        <Text
          className={danger ? "text-red-500" : "text-black dark:text-white"}
          style={{ fontFamily: "Jost-Medium", fontSize: 16 }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 13 }}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {!danger ? <Ionicons name="chevron-forward" size={18} color={isDark ? "#71717a" : "#9ca3af"} /> : null}
    </TouchableOpacity>
  )
}

// NOTIF: baris dengan saklar (untuk preferensi notifikasi)
type SwitchRowProps = {
  icon: keyof typeof Ionicons.glyphMap
  title: string
  subtitle?: string
  value: boolean
  onValueChange: (value: boolean) => void
}

export function SettingsSwitchRow({ icon, title, subtitle, value, onValueChange }: SwitchRowProps) {
  const isDark = useColorScheme() === "dark"

  return (
    <TouchableOpacity
      onPress={() => onValueChange(!value)}
      activeOpacity={0.6}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={title}
      className="flex-row items-center"
      style={{ minHeight: 60, paddingHorizontal: 12, paddingVertical: 10, gap: 12 }}
    >
      <View className="bg-white dark:bg-black items-center justify-center" style={{ width: 36, height: 36, borderRadius: 12 }}>
        <Ionicons name={icon} size={20} color={isDark ? "#ffffff" : "#000000"} />
      </View>

      <View style={{ flex: 1 }}>
        <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Medium", fontSize: 16 }}>{title}</Text>
        {subtitle ? (
          <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 13 }}>{subtitle}</Text>
        ) : null}
      </View>

      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: isDark ? "#404040" : "#d1d5db", true: "#2563eb" }}
        thumbColor="#ffffff"
      />
    </TouchableOpacity>
  )
}

type GroupProps = { title?: string; children: React.ReactNode }

export function SettingsGroup({ title, children }: GroupProps) {
  const items = React.Children.toArray(children)

  return (
    <View style={{ gap: 8 }}>
      {title ? (
        <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost-Medium", fontSize: 13, paddingHorizontal: 4 }}>
          {title}
        </Text>
      ) : null}
      <View className="bg-gray-100 dark:bg-neutral-900" style={{ borderRadius: 18, overflow: "hidden" }}>
        {items.map((child, i) => (
          <View key={i}>
            {child}
            {i < items.length - 1 ? <View className="bg-gray-200 dark:bg-neutral-800" style={{ height: 1, marginLeft: 60 }} /> : null}
          </View>
        ))}
      </View>
    </View>
  )
}