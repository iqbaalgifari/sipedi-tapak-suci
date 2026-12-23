import { View, Text, useColorScheme, TouchableOpacity, Image } from 'react-native'
import React, { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { MartialArtRepository } from '@/repository/user/MartialArtRepository'
import EmptyUnfinishedTraining from '@/components/ui/empty-component/EmptyUnfinishedTraining'
import ScreenLoader from '@/components/ui/utils/ScreenLoader'

const martialArtRepository = new MartialArtRepository()

type RootStackParamList = {
  "start-training": {
    trainingId: string
    status: string
  }
}

export default function UnfinishedTrainingScreen() {
  const colorScheme = useColorScheme()
  const { t } = useTranslation()
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const [inProgressTraining, setInProgressTraining] = useState<any>(null)
  const [loading, setLoading] = useState<boolean>(true)

  useFocusEffect(
    useCallback(() => {
      getAllInProgressTraining()
    }, [])
  )

  const getAllInProgressTraining = async () => {
    try {
      const response = await martialArtRepository.GetInProgressTraining()
      if (response?.status === 200) {
        setInProgressTraining(response.data)
      }
    } catch (error: any) {
      console.error("Error :", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) return <ScreenLoader screenLoading={loading} />

  if (!inProgressTraining) return <EmptyUnfinishedTraining />

  return (
    <View className='bg-white dark:bg-black w-full h-full p-3'>
      <TouchableOpacity
        className='flex-row justify-start items-center gap-x-3 bg-gray-100 dark:bg-neutral-900 rounded-2xl p-3'
        onPress={() =>
          navigation.navigate("start-training", {
            trainingId: inProgressTraining.training_id,
            status: "continue",
          })
        }
      >
        {inProgressTraining.training_image ? (
          <Image resizeMode='cover' source={{ uri: inProgressTraining.training_image }} style={{ width: 80, height: 80, borderRadius: 12 }} />
        ) : (
          <View style={{ width: 80, height: 80, borderRadius: 12, backgroundColor: "#2563eb" }} />
        )}
        <View className='flex-col flex-1' style={{ gap: 4 }}>
          <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
            {inProgressTraining.training_name}
          </Text>
          <View className='flex-row justify-start items-center' style={{ gap: 6 }}>
            {inProgressTraining.estimated_minutes != null && (
              <>
                <Text style={{ fontFamily: "Jost", fontSize: 14, color: colorScheme === "dark" ? "#d4d4d8" : "#6b7280" }}>
                  {inProgressTraining.estimated_minutes} {t("exercise_list.mins")}
                </Text>
                <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: colorScheme === "dark" ? "#d4d4d8" : "#6b7280" }} />
              </>
            )}
            <Text style={{ fontFamily: "Jost", fontSize: 14, color: colorScheme === "dark" ? "#d4d4d8" : "#6b7280" }}>
              {inProgressTraining.exercises?.length ?? 0} {t("exercise_list.exercises")}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </View>
  )
}
