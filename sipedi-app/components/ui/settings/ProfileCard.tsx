import { View, Text, TouchableOpacity } from "react-native"
import React from "react"
import { LinearGradient } from "expo-linear-gradient"
import { Ionicons } from "@expo/vector-icons"
import { Skeleton } from "moti/skeleton"
import Avatar from "./Avatar"

type Props = {
  loading: boolean
  username?: string
  email?: string
  image?: string | null
  roleLabel: string
  onPressAvatar: () => void
  onPressEdit: () => void
}

const SKELETON_COLORS = ["rgba(255,255,255,0.18)", "rgba(255,255,255,0.32)"]

// Satu-satunya elemen "berwarna kuat" di layar pengaturan
export default function ProfileCard({ loading, username, email, image, roleLabel, onPressAvatar, onPressEdit }: Props) {
  return (
    <LinearGradient
      colors={["#2563eb", "#1e3a8a"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ borderRadius: 24, padding: 16, flexDirection: "row", alignItems: "center", gap: 14 }}
    >
      {loading ? (
        <>
          <Skeleton radius="round" width={72} height={72} colors={SKELETON_COLORS} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton radius={6} width={140} height={20} colors={SKELETON_COLORS} />
            <Skeleton radius={6} width={100} height={14} colors={SKELETON_COLORS} />
          </View>
        </>
      ) : (
        <>
          <TouchableOpacity onPress={onPressAvatar} accessibilityLabel="Ubah foto profil" activeOpacity={0.85}>
            <Avatar uri={image} name={username} size={100} backgroundColor="rgba(255,255,255,0.22)" />
            <View style={{ position: "absolute", right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: "white", alignItems: "center", justifyContent: "center" }}>
              <Ionicons name="camera" size={14} color="#2563eb" />
            </View>
          </TouchableOpacity>

          <View style={{ flex: 1, gap: 2 }}>
            <Text numberOfLines={1} style={{ fontFamily: "Jost-Bold", fontSize: 22, color: "white" }}>{username}</Text>
            <Text numberOfLines={1} style={{ fontFamily: "Jost", fontSize: 14, color: "#bfdbfe" }}>{email}</Text>
            <View style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100, backgroundColor: "rgba(255,255,255,0.2)" }}>
              <Ionicons name="flash" size={12} color="white" />
              <Text style={{ fontFamily: "Jost-Medium", fontSize: 12, color: "white" }}>{roleLabel}</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={onPressEdit}
            accessibilityLabel="Edit profil"
            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="pencil" size={16} color="white" />
          </TouchableOpacity>
        </>
      )}
    </LinearGradient>
  )
}