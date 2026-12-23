import { View, Text, Image } from "react-native"
import React from "react"

type Props = {
  uri?: string | null
  name?: string
  size?: number
  backgroundColor?: string
}

// Foto profil; kalau belum ada, tampilkan inisial nama
export default function Avatar({ uri, name = "", size = 100, backgroundColor = "#27272a" }: Props) {
  const initial = name.trim().charAt(0).toUpperCase() || "?"

  if (uri) {
    return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor }} />
  }

  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: "Jost-Bold", fontSize: size * 0.42, color: "white" }}>{initial}</Text>
    </View>
  )
}