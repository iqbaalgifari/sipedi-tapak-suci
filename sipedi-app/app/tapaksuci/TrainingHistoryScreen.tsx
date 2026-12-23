import { View, Text, ScrollView, useColorScheme, TouchableOpacity, Image } from 'react-native'
import React, { useEffect, useState } from 'react'
import { MartialArtRepository } from '@/repository/user/MartialArtRepository';
import { DateConverter } from '@/utils/DateConverter';
import { Ionicons } from '@expo/vector-icons';
import { StackActions, useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';

const martialArtRepository = new MartialArtRepository()

const HistoryTraining = () => {
  const [groupedTraining, setGroupedTraining] = useState<{ [key: string]: any[] }>({});
  const colorScheme = useColorScheme()
  const dateConverter = DateConverter
  const navigation = useNavigation<any>()
  const { t } = useTranslation()

  useEffect(() => {
    getAllCompletedTraining()
  }, [])

  const getAllCompletedTraining = async () => {
    try {
      const response = await martialArtRepository.GetAllFinishedTraining()
      if (response.status === 200) {
        const filterByDate = (response.data ?? []).filter((ft: any) => ft.createdAt);
        const grouped: { [key: string]: any[] } = {};

        filterByDate.forEach((ft: any) => {
          const dateKey = dateConverter.YYYYMMDD(ft.createdAt);
          if (!grouped[dateKey]) {
            grouped[dateKey] = [];
          }
          grouped[dateKey].push(ft);
        });

        setGroupedTraining(grouped);
      }
    } catch (error: any) {
      console.error("Error : ", error)
    }
  }

  return (
    <>
      <View className='flex-row justify-start p-5 items-center gap-x-6 w-full absolute z-10 top-0 bg-white dark:bg-black'>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name='arrow-back' color={colorScheme === "dark" ? "white" : "black"} size={24} />
        </TouchableOpacity>
        <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
          {t("training_history.History")}
        </Text>
      </View>

      <View className='absolute w-full bottom-5 z-10 px-10'>
        <TouchableOpacity onPress={() => navigation.navigate("tapaksuci")} className="bg-blue-600 dark:bg-white rounded-full">
          <Text className='text-white dark:text-black text-center py-4' style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
            {t("training_history.Done")}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ backgroundColor: colorScheme === "dark" ? "black" : "white", paddingTop: 60 }}
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Bold", fontSize: 20, padding: 12 }}>
          {t("training_history.your_training_history")}
        </Text>
        {Object.entries(groupedTraining)
          .sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime())
          .map(([date, trainings]) => (
            <View className='bg-gray-100 dark:bg-neutral-950 rounded-xl p-5 flex-col gap-y-5 mb-3 mx-3' key={date}>
              <Text className='text-lg font-bold text-black dark:text-white'>{dateConverter.MMMDDYYYY(date)}</Text>
              {trainings.map((ft, idx) => (
                <TouchableOpacity
                  onPress={() =>
                    navigation.dispatch(
                      StackActions.push("exercise-list", {
                        trainingId: ft.training_id,
                        trainingImage: ft.training_image,
                        trainingName: ft.training_name,
                      })
                    )
                  }
                  className='flex-row justify-start gap-x-3 items-center'
                  key={ft.id || idx}
                >
                  {ft.training_image ? (
                    <Image source={{ uri: ft.training_image }} style={{ width: 72, height: 72, borderRadius: 10 }} />
                  ) : null}
                  <View className='flex-col justify-start items-start'>
                    <Text className='text-black dark:text-white' style={{ fontFamily: "Jost", fontSize: 14 }}>
                      {dateConverter.MMMDDHHSS(ft.createdAt)}
                    </Text>
                    <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
                      {ft.training_name}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          ))}
      </ScrollView>
    </>
  )
}

export default HistoryTraining
