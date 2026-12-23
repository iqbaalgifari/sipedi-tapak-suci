import { View, Text, TouchableOpacity } from 'react-native'
import React from 'react'
import { LinearGradient } from 'expo-linear-gradient'
import { useTranslation } from 'react-i18next'

type Props = {
  training: {
    training_name: string
    completed_count?: number
    total_count?: number
    exercises?: any[]
  }
  onPress: () => void
}

const ContinueTrainingCard = ({ training, onPress }: Props) => {
  const { t } = useTranslation()

  const total = training.total_count ?? training.exercises?.length ?? 0
  const done = training.completed_count ?? 0
  const progress = total > 0 ? Math.min(done / total, 1) : 0

  return (
    <View style={{ paddingHorizontal: 12 }}>
      <LinearGradient
        colors={["#2563eb", "#1e3a8a"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 22, padding: 16, gap: 10 }}
      >
        <Text style={{ fontFamily: "Jost-Bold", fontSize: 12, letterSpacing: 1, color: "#bfdbfe" }}>
          {t("home.continue_training").toUpperCase()}
        </Text>

        <View className="flex-row justify-between items-center">
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text numberOfLines={1} style={{ fontFamily: "Jost-Bold", fontSize: 20, color: "white" }}>
              {training.training_name}
            </Text>
            <Text style={{ fontFamily: "Jost", fontSize: 13, color: "#bfdbfe" }}>
              {t("home.exercises_done", { done, total })}
            </Text>
          </View>

          <TouchableOpacity
            onPress={onPress}
            style={{ height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: "white", justifyContent: "center" }}
          >
            <Text style={{ fontFamily: "Jost-Bold", fontSize: 14, color: "#1e3a8a" }}>{t("home.continue")}</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.25)" }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: "white", width: `${progress * 100}%` }} />
        </View>
      </LinearGradient>
    </View>
  )
}

export default ContinueTrainingCard