import { View, Text, TouchableOpacity, Image, useColorScheme, ActivityIndicator } from 'react-native'
import React, { useEffect, useState } from 'react'
import { FlashList } from "@shopify/flash-list"
import { useTranslation } from 'react-i18next'
import { StackActions, useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { PublicRepository } from '@/repository/public/PublicRepository'
import EmptySearchMartialArt from './EmptySearchMartialArt'
import ScreenLoader from '../utils/ScreenLoader'

type ExerciseListParams = {
  trainingId: string
  trainingImage?: string | null
  trainingName: string
  estimatedMinutes?: number | null
}

const Separator = () => <View style={{ height: 14 }} />
const publicRepository = new PublicRepository()

const TrainingSearchItem = ({
  item,
  isDark,
  t,
  onPress,
}: {
  item: any
  isDark: boolean
  t: any
  onPress: (params: ExerciseListParams) => void
}) => {
  const exerciseCount = item.exercises?.length ?? item.exerciseCount ?? 0

  return (
    <TouchableOpacity
      className='flex-row justify-start items-center gap-x-3 bg-white dark:bg-black p-3 rounded-2xl'
      onPress={() =>
        onPress({
          trainingId: item.id,
          trainingImage: item.training_image,
          trainingName: item.training_name,
          estimatedMinutes: item.estimated_minutes ?? null,
        })
      }
    >
      {item.training_image ? (
        <Image resizeMode='cover' source={{ uri: item.training_image }} style={{ width: 76, height: 76, borderRadius: 12 }} />
      ) : (
        <View style={{ width: 76, height: 76, borderRadius: 12, backgroundColor: "#2563eb" }} />
      )}
      <View className='flex-col flex-1' style={{ gap: 4 }}>
        <Text numberOfLines={1} className='text-black dark:text-white' style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
          {item.training_name}
        </Text>
        <View className='flex-row justify-start items-center' style={{ gap: 6 }}>
          {item.estimated_minutes != null ? (
            <>
              <Text style={{ fontFamily: "Jost", fontSize: 14, color: isDark ? "#d4d4d8" : "#6b7280" }}>
                {item.estimated_minutes} {t("exercise_list.mins")}
              </Text>
              <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: isDark ? "#d4d4d8" : "#6b7280" }} />
            </>
          ) : null}
          <Text style={{ fontFamily: "Jost", fontSize: 14, color: isDark ? "#d4d4d8" : "#6b7280" }}>
            {exerciseCount} {t("search_training.exercises")}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  )
}

export default function SearchTrainingList({ search }: { search: string | undefined }) {
  const navigation = useNavigation<NativeStackNavigationProp<any>>()
  const { t } = useTranslation()
  const colorScheme = useColorScheme()
  const [limit, setLimit] = useState<number>(12)
  const [loading, setLoading] = useState<boolean>(true)
  const [loadingLimit, setLoadingLimit] = useState<boolean>(false)
  const [trainingList, setTrainingList] = useState<any[]>([])

  useEffect(() => {
    searchTraining()
  }, [limit, search])

  const searchTraining = async () => {
    setLoadingLimit(true)
    try {
      const response = await publicRepository.SearchTrainings(limit, search)
      if (response.status === 200) {
        setTrainingList(response.data ?? [])
      }
    } catch (error: any) {
      console.error("Error :", error)
    } finally {
      setLoading(false)
      setLoadingLimit(false)
    }
  }

  const openExerciseList = (params: ExerciseListParams) =>
    navigation.dispatch(StackActions.push("exercise-list", params))

  return (
    <>
      {loading ? (
        <ScreenLoader screenLoading={loading} />
      ) : trainingList.length ? (
        <FlashList
          data={trainingList}
          renderItem={({ item }) => (
            <TrainingSearchItem item={item} isDark={colorScheme === "dark"} t={t} onPress={openExerciseList} />
          )}
          keyExtractor={(item) => String(item.id)}
          extraData={colorScheme}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={{ paddingBottom: 24 }}
          onEndReached={() => {
            if (loadingLimit || trainingList.length !== limit) return
            setLimit(limit + 10)
          }}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            loadingLimit ? <ActivityIndicator size="large" color={colorScheme === "dark" ? "white" : "#2563eb"} /> : null
          }
          showsVerticalScrollIndicator={false}
        />
      ) : (
        <EmptySearchMartialArt />
      )}
    </>
  )
}
