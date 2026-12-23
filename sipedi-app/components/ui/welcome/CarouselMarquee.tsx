import React from 'react'
import { ActivityIndicator, Alert, Image, Text, TouchableOpacity, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useDispatch, useSelector } from 'react-redux'
import { googleLogin } from '@/context/features/authSlice'

export default function CarouselMarquee() {
  const { t } = useTranslation()
  const dispatch = useDispatch<any>()
  const { isLoading } = useSelector((state: any) => state.auth)

  const handleGoogle = async () => {
    try {
      await dispatch(googleLogin()).unwrap()
    } catch (err: any) {
      if (err?.cancelled) return
      const message =
        typeof err?.message === "string" && err.message.trim()
          ? err.message
          : "Gagal masuk dengan Google. Silakan coba lagi."

      Alert.alert(t("toast.error"), message)
    }
  }

  return (
    <View className='w-full flex-1 h-full bg-black relative'>
      <View className='flex-col items-center w-full absolute z-20 top-14 px-6 gap-y-2'>
        <Text className='text-white text-center uppercase' style={{ fontSize: 34, fontFamily: "Jost-Bold" }}>
          Sipedi Tapak Suci
        </Text>
        <Text className='text-white text-center uppercase' style={{ fontSize: 15, fontFamily: "Jost-Medium" }}>
          {t("welcome.subtitle")}
        </Text>
      </View>

      <Image
        source={require("@/assets/images/tapak-suci.jpg")}
        resizeMethod='resize'
        blurRadius={1}
        resizeMode='cover'
        className='absolute z-10 w-full h-full'
      />
      <View className='absolute z-10 bg-black/50 w-full h-full' />

      <View
        style={{
          flexDirection: "column",
          width: "100%",
          justifyContent: "flex-end",
          alignItems: "center",
          padding: 20,
          zIndex: 10000,
          height: "100%",
        }}
      >
        <View className='flex-col items-center mb-8 w-full' style={{ gap: 14 }}>
          <Text
            className='text-gray-200 text-center px-4'
            style={{ fontSize: 14, fontFamily: "Jost", lineHeight: 20 }}
          >
            {t("welcome.description")}
          </Text>

          <TouchableOpacity
            onPress={handleGoogle}
            disabled={isLoading}
            activeOpacity={0.85}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 12,
              paddingHorizontal: 24,
              paddingVertical: 18,
              borderRadius: 100,
              width: "100%",
              backgroundColor: "white",
              opacity: isLoading ? 0.7 : 1,
            }}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="black" />
            ) : (
              <Image
                source={{
                  uri: "https://res.cloudinary.com/dzdhs3n3g/image/upload/v1794903970/Google__G__logo.svg_jtjkxm.webp",
                }}
                width={20}
                height={20}
              />
            )}
            <Text
              className='text-center uppercase'
              style={{ fontSize: 15, fontFamily: "Jost-Bold", color: "black" }}
            >
              {t("welcome.continue")}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
}
