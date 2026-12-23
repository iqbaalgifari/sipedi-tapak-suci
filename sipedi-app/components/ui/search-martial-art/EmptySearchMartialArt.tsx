import { View, Text, Image } from 'react-native'
import React from 'react'
import { useTranslation } from 'react-i18next'

export default function EmptyMartialArt() {

  const { t } = useTranslation()

  return (
    <View className='flex-col justify-start items-center gap-y-6 w-full h-full'>
        <Image source={require("../../../assets/images/training-not-found.png")}  className='w-full h-[280px]'/>
        <View className='flex-col justify-center items-center gap-y-3'>
            <Text className='text-black dark:text-white' style={{fontFamily: "Jost-Bold", fontSize: 24}}>{t("search_training.no_training_found")}</Text>
            <Text className='text-black dark:text-white text-center' style={{fontFamily: "Jost", fontSize: 16}}>{t("search_training.no_search_training_data")}</Text>
        </View>
    </View>
  )
}