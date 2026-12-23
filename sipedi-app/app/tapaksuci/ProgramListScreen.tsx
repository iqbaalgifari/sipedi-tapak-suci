import { View, Text, ScrollView, TouchableOpacity, useColorScheme, RefreshControl, Alert } from 'react-native'
import React, { useCallback, useState } from 'react'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { MartialArtRepository } from '@/repository/user/MartialArtRepository'
import ScreenLoader from '@/components/ui/utils/ScreenLoader'

const repo = new MartialArtRepository()

const PERIOD_LABEL: Record<string, string> = {
  Daily: "Harian",
  Weekly: "Mingguan",
  Monthly: "Bulanan",
}

type StackParamList = {
  "program-detail": { programId: string }
}

export default function ProgramListScreen() {
  const isDark = useColorScheme() === "dark"
  const { t } = useTranslation()
  const navigation = useNavigation<NativeStackNavigationProp<StackParamList>>()
  const [tab, setTab] = useState<"mine" | "public">("mine")
  const [programs, setPrograms] = useState<any[]>([])
  const [publicPrograms, setPublicPrograms] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [enrollingId, setEnrollingId] = useState<string | null>(null)

  const loadPrograms = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    try {
      const [mineRes, pubRes] = await Promise.all([
        repo.GetMyPrograms(),
        repo.GetPublicPrograms(),
      ])
      if (mineRes?.status === 200) {
        setPrograms(mineRes.data ?? [])
      }
      if (pubRes?.status === 200) {
        setPublicPrograms(pubRes.data ?? [])
      }
    } catch (error) {
      console.error("Error loading programs:", error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleEnroll = async (programId: string) => {
    setEnrollingId(programId)
    try {
      const res = await repo.EnrollPublicProgram(programId)
      Alert.alert(t("toast.success"), res?.message || t("program.enroll_success"))
      await loadPrograms()
    } catch (error: any) {
      Alert.alert(t("toast.error"), typeof error === "string" ? error : "Gagal mendaftar ke jurnal.")
    } finally {
      setEnrollingId(null)
    }
  }

  useFocusEffect(
    useCallback(() => {
      loadPrograms()
    }, [])
  )

  if (loading) return <ScreenLoader screenLoading={loading} />

  const activeList = tab === "mine" ? programs : publicPrograms

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: isDark ? "black" : "white" }}
      contentContainerStyle={{ padding: 14, paddingBottom: 120, gap: 12 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => loadPrograms(true)} tintColor={isDark ? "#fff" : "#2563eb"} />
      }
    >
      <View className="flex-row" style={{ gap: 8 }}>
        <TouchableOpacity
          onPress={() => setTab("mine")}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 100,
            alignItems: "center",
            backgroundColor: tab === "mine" ? (isDark ? "#ffffff" : "#000000") : (isDark ? "#171717" : "#f3f4f6"),
          }}
        >
          <Text
            style={{
              fontFamily: "Jost-Bold",
              fontSize: 13,
              color: tab === "mine" ? (isDark ? "#000000" : "#ffffff") : (isDark ? "#d4d4d4" : "#374151"),
            }}
          >
            {t("program.tab_mine")} ({programs.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab("public")}
          style={{
            flex: 1,
            paddingVertical: 10,
            borderRadius: 100,
            alignItems: "center",
            backgroundColor: tab === "public" ? (isDark ? "#ffffff" : "#000000") : (isDark ? "#171717" : "#f3f4f6"),
          }}
        >
          <Text
            style={{
              fontFamily: "Jost-Bold",
              fontSize: 13,
              color: tab === "public" ? (isDark ? "#000000" : "#ffffff") : (isDark ? "#d4d4d4" : "#374151"),
            }}
          >
            {t("program.tab_public")} ({publicPrograms.length})
          </Text>
        </TouchableOpacity>
      </View>

      {activeList.length === 0 ? (
        <View className="items-center justify-center py-20 px-6" style={{ gap: 10 }}>
          <Ionicons name="calendar-clear-outline" size={48} color={isDark ? "#6b7280" : "#9ca3af"} />
          <Text className="text-black dark:text-white text-center" style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
            {tab === "mine" ? t("program.empty_title") : t("program.public_empty_title")}
          </Text>
          <Text className="text-gray-500 dark:text-gray-400 text-center" style={{ fontFamily: "Jost", fontSize: 14 }}>
            {tab === "mine" ? t("program.empty_message") : t("program.public_empty_message")}
          </Text>
        </View>
      ) : (
        activeList.map((prog: any) => (
          <View
            key={prog.id}
            className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4"
            style={{ gap: 8 }}
          >
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate("program-detail", { programId: prog.id })}
              style={{ gap: 8 }}
            >
              <View className="flex-row justify-between items-center">
                <View className="flex-row items-center flex-wrap" style={{ gap: 6, flex: 1 }}>
                  <View style={{ backgroundColor: isDark ? "#1e3a8a" : "#dbeafe", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 }}>
                    <Text style={{ fontFamily: "Jost-Bold", fontSize: 11, color: isDark ? "#93c5fd" : "#1d4ed8" }}>
                      {PERIOD_LABEL[prog.period_type] ?? prog.period_type}
                    </Text>
                  </View>
                  {prog.is_public ? (
                    <View style={{ backgroundColor: isDark ? "#082f49" : "#e0f2fe", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 }}>
                      <Text style={{ fontFamily: "Jost-Bold", fontSize: 11, color: isDark ? "#7dd3fc" : "#0369a1" }}>
                        {t("program.public_badge")}
                      </Text>
                    </View>
                  ) : null}
                  {prog.class?.class_name ? (
                    <View style={{ backgroundColor: isDark ? "#262626" : "#e5e7eb", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 }}>
                      <Text className="text-gray-700 dark:text-gray-200" style={{ fontFamily: "Jost-Medium", fontSize: 11 }}>
                        {prog.class.class_name} ({prog.class.class_type})
                        {prog.age_group?.age_group_name ? ` • ${prog.age_group.age_group_name}` : ""}
                        {prog.weight_class?.weight_class_name
                          ? ` • ${prog.weight_class.weight_class_name} (${prog.weight_class.min_weight_kg}–${prog.weight_class.max_weight_kg} kg)`
                          : ""}
                        {prog.seni_category?.category_name ? ` • ${prog.seni_category.category_name}` : ""}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color={isDark ? "#9ca3af" : "#6b7280"} />
              </View>

              <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 17 }}>
                {prog.program_name}
              </Text>

              {prog.coach?.name ? (
                <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
                  Pelatih: {prog.coach.name}
                </Text>
              ) : null}

              {prog.program_description ? (
                <Text numberOfLines={2} className="text-gray-600 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 13 }}>
                  {prog.program_description}
                </Text>
              ) : null}

              <View className="flex-row justify-between items-center pt-1">
                <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
                  {prog.start_date} s/d {prog.end_date}
                </Text>
                <Text className="text-blue-600 dark:text-blue-400" style={{ fontFamily: "Jost-Bold", fontSize: 12 }}>
                  {t("program.sessions_count", { count: prog.total_schedules ?? 0 })}
                </Text>
              </View>
            </TouchableOpacity>

            {tab === "public" ? (
              <View style={{ borderTopWidth: 1, borderTopColor: isDark ? "#262626" : "#e5e7eb", paddingTop: 10 }}>
                {prog.is_enrolled ? (
                  <View style={{ alignSelf: "flex-start", backgroundColor: isDark ? "#042f2e" : "#ccfbf1", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 100 }}>
                    <Text style={{ fontFamily: "Jost-Bold", fontSize: 12, color: isDark ? "#5eead4" : "#0f766e" }}>
                      {t("program.enrolled_badge")}
                    </Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    disabled={enrollingId === prog.id}
                    onPress={() => handleEnroll(prog.id)}
                    style={{
                      backgroundColor: "#2563eb",
                      borderRadius: 100,
                      paddingVertical: 10,
                      alignItems: "center",
                      opacity: enrollingId === prog.id ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ fontFamily: "Jost-Bold", fontSize: 13, color: "#ffffff" }}>
                      {enrollingId === prog.id ? t("program.enrolling") : t("program.enroll_btn")}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null}
          </View>
        ))
      )}
    </ScrollView>
  )
}
