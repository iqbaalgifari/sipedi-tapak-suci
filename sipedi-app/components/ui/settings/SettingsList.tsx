import { View, ScrollView, Text } from "react-native"
import React, { useCallback, useState } from "react"
import { useFocusEffect, useNavigation } from "@react-navigation/native"
import * as ImagePicker from "expo-image-picker"
import { useTranslation } from "react-i18next"
import { useDispatch } from "react-redux"
import { AuthRepository } from "@/repository/auth/AuthRepository"
import { ShowToast } from "@/components/ui/utils/ShowToast"
import { logout } from "@/context/features/authSlice"
import ProfileCard from "./ProfileCard"
import { SettingsGroup, SettingsRow, SettingsSwitchRow } from "./SettingsRow"
import { NotificationRepository } from "@/repository/user/NotificationRepository"
import { unregisterPushToken } from "@/hooks/usePushNotification"
import { setUnreadCount } from "@/hooks/useUnreadCount"
import PhotoSheet from "./PhotoSheet"
import ConfirmModal from "./ConfirmModal"

const authRepository = new AuthRepository()
const notificationRepository = new NotificationRepository()

type UserClassItem = {
  id: string
  class_id: string
  class_name: string | null
  class_type: string | null
  age_group_id: string
  age_group_name: string | null
  weight_class_id: string | null
  weight_class_name: string | null
  min_weight_kg: number | null
  max_weight_kg: number | null
  seni_category_id: string | null
  seni_category_name: string | null
}

type UserProfile = {
  username: string
  role: string
  image: string | null
  email: { email: string }
  classes?: UserClassItem[]
}

export default function SettingsList() {
  const navigation = useNavigation<any>()
  const { t } = useTranslation()
  const dispatch = useDispatch()

  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(false)
  const [photoSheet, setPhotoSheet] = useState(false)
  const [logoutModal, setLogoutModal] = useState(false)
  const [loadingLogout, setLoadingLogout] = useState(false)
  const [prefs, setPrefs] = useState({ achievements: true, reminders: true })

  useFocusEffect(
    useCallback(() => {
      getUserProfile()
      loadPreferences()
    }, [])
  )

  const getUserProfile = async () => {
    setLoading(true)
    try {
      const response = await authRepository.GetProfile()
      if (response.status === 200) setProfile(response.data)
    } catch (error: any) {
      console.log("Error while getting user profile : ", error)
    } finally {
      setLoading(false)
    }
  }

  const loadPreferences = async () => {
    try {
      const response = await notificationRepository.GetPreferences()
      if (response?.status === 200) setPrefs(response.data)
    } catch (error: any) {
      console.log("Error while getting notification preferences : ", error)
    }
  }

  const togglePreference = async (key: "achievements" | "reminders", value: boolean) => {
    const previous = prefs
    setPrefs({ ...prefs, [key]: value })
    try {
      await notificationRepository.UpdatePreferences({ [key]: value })
    } catch (error: any) {
      setPrefs(previous)
      ShowToast("error", t("toast.error"), typeof error === "string" ? error : "Gagal memperbarui preferensi.")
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

    if (!result.canceled) await uploadImage(result.assets[0].uri)
  }

  const uploadImage = async (uri: string) => {
    setLoading(true)
    setPhotoSheet(false)
    try {
      const formData = new FormData()
      formData.append("image", { uri, name: "profile.jpg", type: "image/jpeg" } as any)

      const response = await authRepository.UpdateImage(formData)
      if (response.status === 200) {
        ShowToast("success", t("toast.success"), response.message || "Foto profil berhasil diperbarui.")
        getUserProfile()
      }
    } catch (error: any) {
      console.error("Error uploading image:", error)
      ShowToast("error", t("toast.error"), typeof error === "string" ? error : "Gagal mengunggah foto.")
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteProfilePic = async () => {
    setPhotoSheet(false)
    setLoading(true)
    try {
      const response = await authRepository.DeleteImage()
      if (response.status === 200) {
        ShowToast("success", t("toast.success"), response.message || "Foto profil berhasil dihapus.")
        getUserProfile()
      }
    } catch (error: any) {
      ShowToast("error", t("toast.error"), typeof error === "string" ? error : "Gagal menghapus foto profil.")
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    setLoadingLogout(true)
    try {
      await unregisterPushToken()
      setUnreadCount(0)

      const response = await authRepository.Logout()
      if (response.status === 201) {
        setLogoutModal(false)
        dispatch(logout())
        ShowToast("success", t("toast.success"), response.message || "Berhasil keluar.")
        navigation.reset({ index: 0, routes: [{ name: "welcome" as never }] })
      }
    } catch (error: any) {
      console.error(error)
      ShowToast("error", t("toast.error"), typeof error === "string" ? error : "Gagal keluar dari akun.")
    } finally {
      setLoadingLogout(false)
    }
  }

  const classes = profile?.classes ?? []
  const classSummary =
    classes.length > 0
      ? classes
          .map((c) => {
            const age = c.age_group_name ?? "-"
            const detail = c.weight_class_name ? `, ${c.weight_class_name}` : c.seni_category_name ? `, ${c.seni_category_name}` : ""
            return `${c.class_name} (${age}${detail})`
          })
          .join(", ")
      : "Belum terdaftar di kelas"

  return (
    <>
      <PhotoSheet
        visible={photoSheet}
        hasPhoto={!!profile?.image}
        onClose={() => setPhotoSheet(false)}
        onPick={pickImage}
        onRemove={handleDeleteProfilePic}
      />

      <ConfirmModal
        visible={logoutModal}
        title={t("settings.logout_title")}
        message={t("settings.logout_message")}
        confirmLabel={t("settings.logout")}
        cancelLabel={t("settings.cancel")}
        loading={loadingLogout}
        onConfirm={handleLogout}
        onCancel={() => setLogoutModal(false)}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 16, paddingBottom: 120, gap: 20 }}
      >
        <ProfileCard
          loading={loading && !profile}
          username={profile?.username}
          email={profile?.email?.email}
          image={profile?.image}
          roleLabel={t("settings.fighter")}
          onPressAvatar={() => setPhotoSheet(true)}
          onPressEdit={() => navigation.navigate("settings/edit-profile")}
        />

        {classes.length > 0 ? (
          <View className="flex-row flex-wrap px-1" style={{ gap: 8 }}>
            {classes.map((c) => (
              <View
                key={c.id}
                className="bg-blue-50 dark:bg-neutral-900 border border-blue-200 dark:border-neutral-800 rounded-full px-3 py-1.5"
              >
                <Text className="text-blue-700 dark:text-blue-300" style={{ fontFamily: "Jost-Medium", fontSize: 12 }}>
                  {c.class_type}: {c.class_name} • {c.age_group_name ?? "-"}
                  {c.weight_class_name ? ` • ${c.weight_class_name} (${c.min_weight_kg}–${c.max_weight_kg} kg)` : ""}
                  {c.seni_category_name ? ` • ${c.seni_category_name}` : ""}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <SettingsGroup title={t("settings.account")}>
          <SettingsRow
            icon="person-outline"
            title={t("settings.personal_information")}
            subtitle={classSummary}
            onPress={() => navigation.navigate("settings/edit-profile")}
          />
        </SettingsGroup>

        <SettingsGroup title={t("settings.preferences")}>
          <SettingsSwitchRow
            icon="trophy-outline"
            title={t("settings.achievement_notifications")}
            subtitle={t("settings.achievement_notifications_hint")}
            value={prefs.achievements}
            onValueChange={(value) => togglePreference("achievements", value)}
          />
          <SettingsSwitchRow
            icon="alarm-outline"
            title={t("settings.reminder_notifications")}
            subtitle={t("settings.reminder_notifications_hint")}
            value={prefs.reminders}
            onValueChange={(value) => togglePreference("reminders", value)}
          />
        </SettingsGroup>

        <SettingsGroup title={t("settings.more")}>
          <SettingsRow
            icon="information-circle-outline"
            title={t("settings.about_developer")}
            onPress={() => navigation.navigate("settings/about-developer", { uri: "https://iqbalghifar.vercel.app/" })}
          />
        </SettingsGroup>

        <SettingsGroup>
          <SettingsRow icon="exit-outline" title={t("settings.logout")} danger onPress={() => setLogoutModal(true)} />
        </SettingsGroup>
      </ScrollView>
    </>
  )
}
