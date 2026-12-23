import { View, Text, TouchableOpacity, ScrollView } from "react-native"
import React, { useCallback, useRef, useState } from "react"
import * as ImagePicker from "expo-image-picker"
import { Ionicons } from "@expo/vector-icons"
import { useFocusEffect, useNavigation } from "@react-navigation/native"
import { useTranslation } from "react-i18next"
import { AuthRepository } from "@/repository/auth/AuthRepository"
import { ShowToast } from "@/components/ui/utils/ShowToast"
import ScreenLoader from "../utils/ScreenLoader"
import Avatar from "./Avatar"
import FormField from "./FormField"
import FooterButton from "./FooterButton"
import ReadOnlyField from "../ReadOnlyField"

const authRepository = new AuthRepository()

export default function EditProfileForm() {
  const navigation = useNavigation<any>()
  const { t } = useTranslation()

  const [initial, setInitial] = useState({ username: "", email: "", image: "" })
  const [classes, setClasses] = useState<any[]>([])
  const [username, setUsername] = useState("")
  const [newImageUri, setNewImageUri] = useState<string | null>(null)
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [screenLoading, setScreenLoading] = useState(true)
  const usernameLoaded = useRef(false)

  useFocusEffect(
    useCallback(() => {
      getUserProfile()
    }, [])
  )

  const getUserProfile = async () => {
    try {
      const response = await authRepository.GetProfile()
      if (response.status === 200) {
        const data = {
          username: response.data.username || "",
          email: response.data.email?.email || "",
          image: response.data.image || "",
        }
        setInitial(data)
        setClasses(response.data.classes ?? [])
        if (!usernameLoaded.current) {
          setUsername(data.username)
          usernameLoaded.current = true
        }
      }
    } catch (error: any) {
      console.log("Error while getting user profile : ", error)
    } finally {
      setScreenLoading(false)
    }
  }

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
    if (!permission.granted) {
      ShowToast("error", "Izin Diperlukan", "Aplikasi memerlukan akses ke galeri foto Anda.")
      return
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    })

    if (!result.canceled) setNewImageUri(result.assets[0].uri)
  }

  const trimmedUsername = username.trim()
  const dirty = trimmedUsername !== initial.username || !!newImageUri
  const valid = trimmedUsername.length > 0

  const updateProfile = async () => {
    setLoading(true)
    setUsernameError(null)

    try {
      const usernameChanged = trimmedUsername !== initial.username
      const formData = new FormData()
      if (usernameChanged) formData.append("username", trimmedUsername)
      if (newImageUri) formData.append("image", { uri: newImageUri, name: "profile.jpg", type: "image/jpeg" } as any)

      const response = usernameChanged
        ? await authRepository.UpdateUserProfile(formData)
        : await authRepository.UpdateImage(formData)

      if (response.status === 200) {
        ShowToast("success", t("toast.success"), response.message || "Profil berhasil diperbarui.")
        navigation.goBack()
      }
    } catch (error: any) {
      const msg = typeof error === "string" ? error : "Gagal memperbarui profil."
      if (msg.toLowerCase().includes("nama")) {
        setUsernameError(msg)
      } else {
        ShowToast("error", t("toast.error"), msg)
      }
    } finally {
      setLoading(false)
    }
  }

  if (screenLoading) return <ScreenLoader screenLoading={screenLoading} />

  return (
    <>
      <FooterButton label={t("edit_profile.save")} onPress={updateProfile} disabled={!dirty || !valid} loading={loading} />

      <ScrollView
        className="flex-1 bg-white dark:bg-black"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 14, paddingTop: 24, paddingBottom: 120, gap: 22 }}
      >
        <View style={{ alignItems: "center", gap: 10 }}>
          <TouchableOpacity onPress={pickImage} activeOpacity={0.85} accessibilityLabel={t("edit_profile.change_photo")}>
            <Avatar uri={newImageUri ?? initial.image} name={username} size={104} />
            <View className="bg-blue-600 items-center justify-center" style={{ position: "absolute", right: 0, bottom: 0, width: 34, height: 34, borderRadius: 17 }}>
              <Ionicons name="camera" size={16} color="white" />
            </View>
          </TouchableOpacity>
          <TouchableOpacity onPress={pickImage}>
            <Text className="text-blue-600 dark:text-white" style={{ fontFamily: "Jost-Medium", fontSize: 15 }}>
              {t("edit_profile.change_photo")}
            </Text>
          </TouchableOpacity>
        </View>

        <FormField
          label={t("edit_profile.username")}
          icon="person-outline"
          value={username}
          onChangeText={(v) => { setUsername(v); setUsernameError(null) }}
          placeholder={t("edit_profile.username")}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={50}
          error={usernameError}
        />

        <View style={{ gap: 6 }}>
          <ReadOnlyField label={t("edit_profile.email")} icon="mail-outline" value={initial.email} />
          <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
            {t("edit_profile.email_hint")}
          </Text>
        </View>

        <View style={{ gap: 8 }}>
          <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
            {t("edit_profile.classes_title")}
          </Text>
          {classes.length === 0 ? (
            <View className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4">
              <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 14 }}>
                {t("edit_profile.no_class")}
              </Text>
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {classes.map((c: any) => (
                <View
                  key={c.id}
                  className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4 flex-row items-center justify-between"
                >
                  <View style={{ gap: 2, flex: 1, paddingRight: 8 }}>
                    <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
                      {c.class_name}
                    </Text>
                    <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 13 }}>
                      Golongan Umur: {c.age_group_name ?? "-"}
                    </Text>
                    {c.weight_class_name ? (
                      <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
                        Kelas Berat: {c.weight_class_name} ({c.min_weight_kg}–{c.max_weight_kg} kg)
                      </Text>
                    ) : null}
                    {c.seni_category_name ? (
                      <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
                        Kategori TGR: {c.seni_category_name}
                      </Text>
                    ) : null}
                  </View>
                  <View style={{ backgroundColor: "#dbeafe", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100 }}>
                    <Text style={{ fontFamily: "Jost-Bold", fontSize: 12, color: "#1d4ed8" }}>
                      {c.class_type}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </>
  )
}
