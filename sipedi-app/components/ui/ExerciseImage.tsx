import { View, Text, Image } from 'react-native'
import React from 'react'

type Props = {
  uri?: string | null
  name: string
  className?: string // ukuran/bentuk, dipakai sama untuk gambar maupun panel nama
}

// Gambar latihan. Kalau latihan tidak punya gambar (admin tidak mengunggahnya),
// nama latihan ditampilkan di area yang sama sehingga layout tidak bergeser.
const ExerciseImage = ({ uri, name, className = "" }: Props) => {
  if (uri) {
    return <Image source={{ uri }} resizeMode="cover" className={className} />
  }

  return (
    <View className={`${className} items-center justify-center px-8 bg-gray-100 dark:bg-neutral-900`}>
      <Text
        numberOfLines={3}
        className="text-black dark:text-white text-center"
        style={{ fontFamily: "Jost-Bold", fontSize: 28, textTransform: "uppercase" }}
      >
        {name}
      </Text>
    </View>
  )
}

export default ExerciseImage