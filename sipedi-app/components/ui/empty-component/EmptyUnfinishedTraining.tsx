import { View, Text, Image } from 'react-native'
import React from 'react'
import { TouchableOpacity } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useTranslation } from 'react-i18next'

type RootStackParamsList = {
    "tapaksuci": undefined
}

export default function EmptyUnfinishedTraining() {

    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamsList>>()
    const { t } = useTranslation()

  return (
    <View className='flex-col justify-center items-center gap-y-6 w-full h-full p-3'>
        <Image source={require("../../../assets/images/unfinished-training-not-found.png")} style={{objectFit: "contain"}}  className='w-full h-[300px]'/>
        <View className='flex-col justify-center items-center gap-y-4 w-full'>
            <Text className='text-black dark:text-white text-center' style={{fontFamily: "Jost-Bold", fontSize: 18}}>{t("unfinished_training.no_unfinished_training_yet")}</Text>
            <Text className='text-black dark:text-white text-center' style={{fontFamily: "Jost", fontSize: 14}}>{t("unfinished_training.you_havent_start_any_training_yet")}</Text>
            <TouchableOpacity onPress={() => navigation.replace("tapaksuci")} className='p-3 bg-blue-600 dark:bg-white rounded-lg w-full'>
                <Text className='text-white dark:text-black text-center' style={{fontFamily: "Jost-Bold", fontSize: 14}}>{t("unfinished_training.start_working_out")}</Text>
            </TouchableOpacity>
        </View>
    </View>
  )
}