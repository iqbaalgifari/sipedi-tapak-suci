import { View, Text, useColorScheme } from 'react-native'
import React from 'react'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'

const StatCard = ({ icon, value, label }: { icon: any; value: string; label: string }) => {

  const colorScheme = useColorScheme()

  return (
    
  <View className="flex-1 bg-gray-100 dark:bg-neutral-900 rounded-2xl p-3" style={{ gap: 2 }}>
    <Ionicons name={icon} size={18} color={icon === "flame" ? "red" : colorScheme === "dark" ? "white" : "blue"} />
    <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 22 }}>{value}</Text>
    <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>{label}</Text>
  </View>
)}

const StatsRow = ({ streak, weeklyMinutes }: { streak: number; weeklyMinutes: number }) => {
  const { t } = useTranslation()

  return (
    <View className="flex-row" style={{ paddingHorizontal: 12, gap: 10 }}>
      <StatCard icon="flame" value={t("home.days", { count: streak })} label={t("home.streak")} />
      <StatCard icon="time-outline" value={t("home.minutes", { count: weeklyMinutes })} label={t("home.this_week")} />
    </View>
  )
}

export default StatsRow