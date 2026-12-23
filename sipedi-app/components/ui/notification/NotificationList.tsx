import { View, Text, TouchableOpacity, RefreshControl, ActivityIndicator, useColorScheme } from "react-native"
import React, { useCallback, useRef, useState } from "react"
import { Ionicons } from "@expo/vector-icons"
import { useFocusEffect, useNavigation } from "@react-navigation/native"
import { useTranslation } from "react-i18next"
import { NotificationRepository } from "@/repository/user/NotificationRepository"
import { setUnreadCount, useUnreadCount } from "@/hooks/useUnreadCount"
import { formatRelativeTime } from "@/utils/FormatRelativeTime"
import { FlashList } from "@shopify/flash-list"

const notificationRepository = new NotificationRepository()
const PAGE_SIZE = 20

type NotificationData = {
  id: string
  type: string
  title: string
  body: string
  params?: any
  route: string
  is_read: boolean
  createdAt: string
}

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  first_workout: "trophy",
  session_milestone: "ribbon",
  streak: "flame",
  unfinished_training: "timer-outline",
  streak_at_risk: "alarm-outline",
  class_assigned: "people-outline",
  program_assigned: "calendar-outline",
  program_self_enrolled: "calendar-outline",
  training_reminder_day_before: "notifications-outline",
  training_reminder_1h: "alarm-outline",
}
const HIGHLIGHT_TYPES = new Set([
  "first_workout",
  "session_milestone",
  "streak",
  "class_assigned",
  "program_assigned",
  "program_self_enrolled",
])

const parseParams = (raw: any): Record<string, any> => {
  if (!raw) return {}
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw)
    } catch {
      return {}
    }
  }
  return raw
}

const NotificationItem = ({
  item,
  isDark,
  timeLabel,
  onPress,
}: {
  item: NotificationData
  isDark: boolean
  timeLabel: string
  onPress: () => void
}) => {
  const highlighted = HIGHLIGHT_TYPES.has(item.type)

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      className="flex-row"
      style={{
        gap: 12,
        padding: 14,
        borderRadius: 18,
        backgroundColor: item.is_read ? (isDark ? "#171717" : "#f3f4f6") : (isDark ? "#0f1a2e" : "#eff6ff"),
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 14,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: highlighted ? "#dbeafe" : isDark ? "#262626" : "#ffffff",
        }}
      >
        <Ionicons
          name={ICONS[item.type] ?? "notifications-outline"}
          size={20}
          color={highlighted ? "#2563eb" : isDark ? "#ffffff" : "#000000"}
        />
      </View>

      <View style={{ flex: 1, gap: 2 }}>
        <View className="flex-row items-center" style={{ gap: 8 }}>
          <Text
            numberOfLines={1}
            className="text-black dark:text-white"
            style={{ flex: 1, fontFamily: item.is_read ? "Jost-Medium" : "Jost-Bold", fontSize: 16 }}
          >
            {item.title}
          </Text>
          {!item.is_read ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#2563eb" }} /> : null}
        </View>
        <Text className="text-gray-600 dark:text-gray-300" style={{ fontFamily: "Jost", fontSize: 14 }}>
          {item.body}
        </Text>
        <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12, marginTop: 2 }}>
          {timeLabel}
        </Text>
      </View>
    </TouchableOpacity>
  )
}

export default function NotificationList() {
  const isDark = useColorScheme() === "dark"
  const { t } = useTranslation()
  const navigation = useNavigation<any>()
  const unreadCount = useUnreadCount()

  const [items, setItems] = useState<NotificationData[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)

  const requestId = useRef(0)

  const load = async (pageNumber: number, mode: "initial" | "refresh" | "more") => {
    const id = ++requestId.current
    if (mode === "refresh") setRefreshing(true)
    if (mode === "more") setLoadingMore(true)

    try {
      const response = await notificationRepository.GetNotifications(pageNumber, PAGE_SIZE, "id")
      if (id !== requestId.current || response?.status !== 200) return

      setItems((prev) =>
        pageNumber === 1
          ? response.data
          : [...prev, ...response.data.filter((n: NotificationData) => !prev.some((p) => p.id === n.id))]
      )
      setPage(pageNumber)
      setTotalPages(response.pagination.totalPages)
      setUnreadCount(response.unread_count)
      setError(false)
    } catch {
      if (id === requestId.current && mode !== "more") setError(true)
    } finally {
      if (id === requestId.current) {
        setLoading(false)
        setRefreshing(false)
        setLoadingMore(false)
      }
    }
  }

  useFocusEffect(
    useCallback(() => {
      load(1, "initial")
    }, [])
  )

  const retry = () => {
    setLoading(true)
    setError(false)
    load(1, "initial")
  }

  const onEndReached = () => {
    if (loading || refreshing || loadingMore || page >= totalPages) return
    load(page + 1, "more")
  }

  const openItem = (item: NotificationData) => {
    if (!item.is_read) {
      setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)))
      setUnreadCount(unreadCount - 1)
      notificationRepository.MarkAsRead(item.id).catch(() => load(1, "refresh"))
    }
    const params = parseParams(item.params)
    if (item.route === "program-list" && params?.program_id) {
      navigation.navigate("program-detail", { programId: params.program_id })
      return
    }
    if (item.route && item.route !== "notifications") {
      navigation.navigate(item.route)
    }
  }

  const markAll = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    setUnreadCount(0)
    try {
      await notificationRepository.MarkAllAsRead()
    } catch {
      load(1, "refresh")
    }
  }

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-black">
        <ActivityIndicator size="large" color={isDark ? "white" : "#2563eb"} />
      </View>
    )
  }

  if (error && items.length === 0) {
    return (
      <View className="flex-1 items-center justify-center bg-white dark:bg-black" style={{ gap: 14, paddingHorizontal: 24 }}>
        <Ionicons name="cloud-offline-outline" size={40} color={isDark ? "#6b7280" : "#9ca3af"} />
        <Text className="text-gray-500 dark:text-gray-300 text-center" style={{ fontFamily: "Jost", fontSize: 16 }}>
          {t("notifications.load_error")}
        </Text>
        <TouchableOpacity onPress={retry} className="bg-blue-600 dark:bg-white" style={{ paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 }}>
          <Text className="text-white dark:text-black" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>{t("notifications.retry")}</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View className="flex-1 bg-white dark:bg-black">
      <FlashList
        data={items}
        extraData={isDark}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <NotificationItem
            item={item}
            isDark={isDark}
            timeLabel={formatRelativeTime(item.createdAt, t as any, "id-ID")}
            onPress={() => openItem(item)}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(1, "refresh")} tintColor={isDark ? "#ffffff" : "#2563eb"} />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          items.length > 0 ? (
            <View className="flex-row items-center justify-between" style={{ marginBottom: 12 }}>
              <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                {t("notifications.unread_count", { count: unreadCount })}
              </Text>
              {unreadCount > 0 ? (
                <TouchableOpacity onPress={markAll} hitSlop={10}>
                  <Text className="text-blue-600 dark:text-white" style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                    {t("notifications.mark_all_read")}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator style={{ marginTop: 16 }} color={isDark ? "white" : "#2563eb"} /> : null}
        ListEmptyComponent={
          <View className="items-center" style={{ gap: 10, paddingVertical: 64, paddingHorizontal: 24 }}>
            <Ionicons name="notifications-off-outline" size={44} color={isDark ? "#6b7280" : "#9ca3af"} />
            <Text className="text-black dark:text-white text-center" style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
              {t("notifications.empty_title")}
            </Text>
            <Text className="text-gray-500 dark:text-gray-400 text-center" style={{ fontFamily: "Jost", fontSize: 14 }}>
              {t("notifications.empty_message")}
            </Text>
          </View>
        }
      />
    </View>
  )
}
