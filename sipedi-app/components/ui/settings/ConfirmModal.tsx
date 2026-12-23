import { View, Text, TouchableOpacity, ActivityIndicator, useColorScheme } from "react-native"
import React from "react"
import Modal from "react-native-modal"
import { Ionicons } from "@expo/vector-icons"

type Props = {
  visible: boolean
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  icon?: keyof typeof Ionicons.glyphMap
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmModal({ visible, title, message, confirmLabel, cancelLabel, icon = "exit-outline", loading, onConfirm, onCancel }: Props) {
  const isDark = useColorScheme() === "dark"

  return (
    <Modal
      isVisible={visible}
      animationIn="fadeIn"
      animationOut="fadeOut"
      onBackdropPress={loading ? undefined : onCancel}
      onBackButtonPress={loading ? undefined : onCancel}
      style={{ margin: 0, justifyContent: "center", paddingHorizontal: 24 }}
    >
      <View className="bg-white dark:bg-neutral-900" style={{ borderRadius: 28, padding: 20, gap: 16, alignItems: "center" }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: "#fee2e2", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={26} color="#dc2626" />
        </View>

        <View style={{ gap: 6, alignItems: "center" }}>
          <Text className="text-black dark:text-white text-center" style={{ fontFamily: "Jost-Bold", fontSize: 20 }}>{title}</Text>
          <Text className="text-gray-500 dark:text-gray-400 text-center" style={{ fontFamily: "Jost", fontSize: 15 }}>{message}</Text>
        </View>

        <View style={{ width: "100%", gap: 8 }}>
          <TouchableOpacity
            onPress={onConfirm}
            disabled={loading}
            activeOpacity={0.85}
            style={{ height: 50, borderRadius: 25, backgroundColor: "#dc2626", alignItems: "center", justifyContent: "center" }}
          >
            {loading ? <ActivityIndicator color="white" /> : (
              <Text style={{ fontFamily: "Jost-Bold", fontSize: 16, color: "white" }}>{confirmLabel}</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={onCancel} disabled={loading} style={{ height: 50, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: "Jost-Medium", fontSize: 16, color: isDark ? "#ffffff" : "#000000" }}>{cancelLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}