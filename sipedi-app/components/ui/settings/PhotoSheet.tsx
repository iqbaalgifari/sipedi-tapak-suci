import { View, Text, TouchableOpacity, useColorScheme } from "react-native"
import React from "react"
import Modal from "react-native-modal"
import { Ionicons } from "@expo/vector-icons"
import { useTranslation } from "react-i18next"

type Props = {
  visible: boolean
  hasPhoto: boolean
  onClose: () => void
  onPick: () => void
  onRemove: () => void
}

export default function PhotoSheet({ visible, hasPhoto, onClose, onPick, onRemove }: Props) {
  const isDark = useColorScheme() === "dark"
  const { t } = useTranslation()

  const Option = ({ icon, label, danger, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; danger?: boolean; onPress: () => void }) => (
    <TouchableOpacity onPress={onPress} activeOpacity={0.6} className="flex-row items-center" style={{ height: 56, gap: 14 }}>
      <View className="bg-gray-100 dark:bg-neutral-800 items-center justify-center" style={{ width: 40, height: 40, borderRadius: 14 }}>
        <Ionicons name={icon} size={20} color={danger ? "#ef4444" : isDark ? "#ffffff" : "#000000"} />
      </View>
      <Text className={danger ? "text-red-500" : "text-black dark:text-white"} style={{ fontFamily: "Jost-Medium", fontSize: 16 }}>{label}</Text>
    </TouchableOpacity>
  )

  return (
    <Modal
      isVisible={visible}
      animationIn="slideInUp"
      animationOut="slideOutDown"
      onBackdropPress={onClose}
      onSwipeComplete={onClose}
      swipeDirection="down"
      style={{ margin: 0, justifyContent: "flex-end" }}
    >
      <View className="bg-white dark:bg-neutral-900" style={{ borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24 }}>
        <View className="bg-gray-300 dark:bg-neutral-700" style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 12 }} />
        <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 18, marginBottom: 4 }}>{t("settings.profile_photo")}</Text>
        <Option icon="image-outline" label={t("settings.upload_image")} onPress={onPick} />
        {hasPhoto ? <Option icon="trash-outline" label={t("settings.delete_pfp")} danger onPress={onRemove} /> : null}
      </View>
    </Modal>
  )
}