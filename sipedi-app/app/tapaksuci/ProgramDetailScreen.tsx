import { View, Text, ScrollView, TouchableOpacity, useColorScheme, Image, Alert } from 'react-native'
import React, { useCallback, useState } from 'react'
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native'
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

const SLOT_COLORS: Record<string, { bg: string; text: string }> = {
  Pagi: { bg: "#fef3c7", text: "#b45309" },
  Siang: { bg: "#dbeafe", text: "#1d4ed8" },
  Sore: { bg: "#ede9fe", text: "#6d28d9" },
}

const formatDateId = (isoDate: string) => {
  const d = new Date(`${isoDate}T12:00:00+07:00`)
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  })
}

const enumerateDates = (start: string, end: string) => {
  const result: string[] = []
  const cur = new Date(`${start}T12:00:00Z`)
  const stop = new Date(`${end}T12:00:00Z`)
  let guard = 0
  while (cur <= stop && guard < 366) {
    result.push(cur.toISOString().slice(0, 10))
    cur.setUTCDate(cur.getUTCDate() + 1)
    guard += 1
  }
  return result
}

const ATTENDANCE_BADGE: Record<string, { bg: string; text: string }> = {
  Hadir: { bg: "#ccfbf1", text: "#0f766e" },
  Izin: { bg: "#e0f2fe", text: "#0369a1" },
  Sakit: { bg: "#fef3c7", text: "#b45309" },
  Alfa: { bg: "#fee2e2", text: "#b91c1c" },
}

type StackParamList = {
  "exercise-list": {
    trainingId: string
    programId?: string
    programScheduleId?: string
    trainingImage?: string | null
    trainingName?: string
    estimatedMinutes?: number | null
  }
}

export default function ProgramDetailScreen() {
  const isDark = useColorScheme() === "dark"
  const { t } = useTranslation()
  const route = useRoute<any>()
  const navigation = useNavigation<NativeStackNavigationProp<StackParamList>>()
  const programId = route.params?.programId ?? ""

  const [program, setProgram] = useState<any>(null)
  const [isEnrolled, setIsEnrolled] = useState(true)
  const [enrolling, setEnrolling] = useState(false)
  const [schedules, setSchedules] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedWeek, setSelectedWeek] = useState<number>(0)

  const loadDetail = async () => {
    if (!programId) {
      setLoading(false)
      return
    }
    try {
      const res = await repo.GetMyProgramSchedules(programId)
      if (res?.status === 200 && res.data) {
        setProgram(res.data.program)
        setIsEnrolled(res.data.is_enrolled !== false)
        setSchedules(res.data.schedules ?? [])
      }
    } catch (error) {
      console.error("Error loading program detail:", error)
    } finally {
      setLoading(false)
    }
  }

  const handleEnroll = async () => {
    setEnrolling(true)
    try {
      const res = await repo.EnrollPublicProgram(programId)
      Alert.alert(t("toast.success"), res?.message || t("program.enroll_success"))
      await loadDetail()
    } catch (error: any) {
      Alert.alert(t("toast.error"), typeof error === "string" ? error : "Gagal mendaftar ke jurnal.")
    } finally {
      setEnrolling(false)
    }
  }

  useFocusEffect(
    useCallback(() => {
      loadDetail()
    }, [programId])
  )

  if (loading) return <ScreenLoader screenLoading={loading} />

  if (!program) {
    return (
      <View className="flex-1 bg-white dark:bg-black items-center justify-center px-6" style={{ gap: 10 }}>
        <Ionicons name="alert-circle-outline" size={44} color="#dc2626" />
        <Text className="text-black dark:text-white text-center" style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
          Program tidak ditemukan
        </Text>
      </View>
    )
  }

  const byDate = schedules.reduce((acc: Record<string, any[]>, s: any) => {
    const key = s.schedule_date
    if (!acc[key]) acc[key] = []
    acc[key].push(s)
    return acc
  }, {})

  const dateList = enumerateDates(program.start_date, program.end_date)
  const totalWeeks = Math.ceil(dateList.length / 7)
  const visibleDates =
    selectedWeek > 0 && selectedWeek <= totalWeeks
      ? dateList.slice((selectedWeek - 1) * 7, selectedWeek * 7)
      : dateList

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: isDark ? "black" : "white" }}
      contentContainerStyle={{ padding: 14, paddingBottom: 120, gap: 16 }}
    >
      {/* Header Program */}
      <View className="bg-blue-600 rounded-3xl p-5" style={{ gap: 8 }}>
        <View className="flex-row flex-wrap items-center" style={{ gap: 6 }}>
          <View style={{ backgroundColor: "rgba(255,255,255,0.22)", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 }}>
            <Text style={{ fontFamily: "Jost-Bold", fontSize: 11, color: "white" }}>
              {PERIOD_LABEL[program.period_type] ?? program.period_type}
            </Text>
          </View>
          {program.is_public ? (
            <View style={{ backgroundColor: "rgba(255,255,255,0.22)", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 }}>
              <Text style={{ fontFamily: "Jost-Bold", fontSize: 11, color: "white" }}>
                {t("program.public_badge")}
              </Text>
            </View>
          ) : null}
          {program.class?.class_name ? (
            <View style={{ backgroundColor: "rgba(255,255,255,0.22)", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 }}>
              <Text style={{ fontFamily: "Jost-Medium", fontSize: 11, color: "white" }}>
                {program.class.class_name} ({program.class.class_type})
              </Text>
            </View>
          ) : null}
          {program.class ? (
            <View style={{ backgroundColor: "rgba(255,255,255,0.22)", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 }}>
              <Text style={{ fontFamily: "Jost-Medium", fontSize: 11, color: "white" }}>
                {program.age_group?.age_group_name ?? t("program.all_categories")}
              </Text>
            </View>
          ) : null}
          {program.weight_class ? (
            <View style={{ backgroundColor: "rgba(255,255,255,0.22)", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 }}>
              <Text style={{ fontFamily: "Jost-Medium", fontSize: 11, color: "white" }}>
                {program.weight_class.weight_class_name} ({Number(program.weight_class.min_weight_kg)}–{Number(program.weight_class.max_weight_kg)} kg)
              </Text>
            </View>
          ) : null}
          {program.seni_category ? (
            <View style={{ backgroundColor: "rgba(255,255,255,0.22)", paddingHorizontal: 10, paddingVertical: 3, borderRadius: 100 }}>
              <Text style={{ fontFamily: "Jost-Medium", fontSize: 11, color: "white" }}>
                {program.seni_category.category_name}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={{ fontFamily: "Jost-Bold", fontSize: 22, color: "white" }}>
          {program.program_name}
        </Text>

        {program.program_description ? (
          <Text style={{ fontFamily: "Jost", fontSize: 14, color: "#dbeafe" }}>
            {program.program_description}
          </Text>
        ) : null}

        <Text style={{ fontFamily: "Jost-Medium", fontSize: 13, color: "#bfdbfe", marginTop: 2 }}>
          Periode: {program.start_date} s/d {program.end_date}
        </Text>

        {program.is_public && !isEnrolled ? (
          <View style={{ marginTop: 8, backgroundColor: "rgba(0,0,0,0.2)", borderRadius: 16, padding: 12, gap: 10 }}>
            <Text style={{ fontFamily: "Jost", fontSize: 12, color: "#dbeafe" }}>
              {t("program.enroll_notice")}
            </Text>
            <TouchableOpacity
              disabled={enrolling}
              onPress={handleEnroll}
              style={{
                backgroundColor: "white",
                borderRadius: 100,
                paddingVertical: 10,
                alignItems: "center",
                opacity: enrolling ? 0.6 : 1,
              }}
            >
              <Text style={{ fontFamily: "Jost-Bold", fontSize: 13, color: "#1d4ed8" }}>
                {enrolling ? t("program.enrolling") : t("program.enroll_btn")}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      {/* Daftar Jadwal per Tanggal */}
      <View className="flex-row items-center justify-between">
        <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
          {t("program.schedule_title")}
        </Text>
        {totalWeeks > 1 ? (
          <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
            {totalWeeks} minggu
          </Text>
        ) : null}
      </View>

      {totalWeeks > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <TouchableOpacity
            onPress={() => setSelectedWeek(0)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 7,
              borderRadius: 100,
              backgroundColor: selectedWeek === 0 ? "#2563eb" : isDark ? "#262626" : "#f3f4f6",
            }}
          >
            <Text
              style={{
                fontFamily: "Jost-Bold",
                fontSize: 12,
                color: selectedWeek === 0 ? "#ffffff" : isDark ? "#e5e5e5" : "#374151",
              }}
            >
              Semua ({dateList.length} hari)
            </Text>
          </TouchableOpacity>
          {Array.from({ length: totalWeeks }, (_, idx) => idx + 1).map((weekNum) => {
            const active = selectedWeek === weekNum
            return (
              <TouchableOpacity
                key={weekNum}
                onPress={() => setSelectedWeek(weekNum)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                  borderRadius: 100,
                  backgroundColor: active ? "#2563eb" : isDark ? "#262626" : "#f3f4f6",
                }}
              >
                <Text
                  style={{
                    fontFamily: "Jost-Bold",
                    fontSize: 12,
                    color: active ? "#ffffff" : isDark ? "#e5e5e5" : "#374151",
                  }}
                >
                  Minggu {weekNum}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>
      ) : null}

      {visibleDates.map((dateStr) => {
        const isSunday = new Date(`${dateStr}T12:00:00Z`).getUTCDay() === 0
        const daySessions = byDate[dateStr] ?? []

        if (isSunday) {
          return (
            <View
              key={dateStr}
              className="bg-amber-50 dark:bg-neutral-900 rounded-2xl p-4 flex-row items-center justify-between"
            >
              <View style={{ flex: 1 }}>
                <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
                  {formatDateId(dateStr)}
                </Text>
                <Text style={{ fontFamily: "Jost-Medium", fontSize: 13, color: "#d97706" }}>
                  {t("program.sunday_label")}
                </Text>
              </View>
              <Ionicons name="sunny-outline" size={22} color="#d97706" />
            </View>
          )
        }

        if (daySessions.length === 0) return null

        return (
          <View key={dateStr} style={{ gap: 8 }}>
            <Text className="text-gray-700 dark:text-gray-200" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
              {formatDateId(dateStr)}
            </Text>

            {daySessions.map((s: any) => {
              const slotStyle = SLOT_COLORS[s.slot] ?? SLOT_COLORS.Pagi
              const training = s.training
              return (
                <TouchableOpacity
                  key={s.id}
                  activeOpacity={0.85}
                  disabled={!training || !isEnrolled}
                  onPress={() => {
                    if (!training || !isEnrolled) return
                    navigation.navigate("exercise-list", {
                      trainingId: training.id,
                      programId,
                      programScheduleId: s.id,
                      trainingImage: training.training_image,
                      trainingName: training.training_name,
                      estimatedMinutes: training.estimated_minutes,
                    })
                  }}
                  className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-3 flex-row items-center"
                  style={{ gap: 12 }}
                >
                  {training?.training_image ? (
                    <Image
                      source={{ uri: training.training_image }}
                      resizeMode="cover"
                      style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: "#27272a" }}
                    />
                  ) : (
                    <View style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: "#2563eb", alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name="barbell-outline" size={26} color="white" />
                    </View>
                  )}

                  <View style={{ flex: 1, gap: 3 }}>
                    <View className="flex-row items-center flex-wrap" style={{ gap: 6 }}>
                      <View style={{ backgroundColor: slotStyle.bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 100 }}>
                        <Text style={{ fontFamily: "Jost-Bold", fontSize: 11, color: slotStyle.text }}>{s.slot}</Text>
                      </View>
                      <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost-Medium", fontSize: 12 }}>
                        {s.start_time} - {s.end_time} WIB
                      </Text>
                      {s.my_attendance ? (
                        <View
                          style={{
                            backgroundColor: (ATTENDANCE_BADGE[s.my_attendance.status] ?? ATTENDANCE_BADGE.Hadir).bg,
                            paddingHorizontal: 8,
                            paddingVertical: 2,
                            borderRadius: 100,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: "Jost-Bold",
                              fontSize: 10,
                              color: (ATTENDANCE_BADGE[s.my_attendance.status] ?? ATTENDANCE_BADGE.Hadir).text,
                            }}
                          >
                            Absen: {s.my_attendance.status}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <Text numberOfLines={1} className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
                      {training?.training_name ?? "Sesi Latihan"}
                    </Text>

                    <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
                      {training?.estimated_minutes != null ? `${training.estimated_minutes} mnt • ` : ""}
                      {training?.exercise_count ?? 0} gerakan
                    </Text>

                    {s.session_focus ? (
                      <Text numberOfLines={2} className="text-blue-600 dark:text-blue-400" style={{ fontFamily: "Jost-Medium", fontSize: 12 }}>
                        {t("program.focus_label")}: {s.session_focus}
                      </Text>
                    ) : null}

                    {s.notes ? (
                      <Text numberOfLines={2} className="text-gray-600 dark:text-gray-300" style={{ fontFamily: "Jost", fontSize: 12 }}>
                        {t("program.instruction_label")}: {s.notes}
                      </Text>
                    ) : null}

                    {s.coach_evaluation ? (
                      <Text numberOfLines={2} className="text-amber-700 dark:text-amber-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
                        {t("program.evaluation_label")}: {s.coach_evaluation}
                      </Text>
                    ) : null}

                    {s.latest_review && s.latest_review.review_status !== "Pending" ? (
                      <Text
                        numberOfLines={2}
                        style={{
                          fontFamily: "Jost-Medium",
                          fontSize: 11,
                          color: s.latest_review.review_status === "Approved" ? "#16a34a" : "#d97706",
                        }}
                      >
                        {s.latest_review.review_status === "Approved" ? t("report.review_approved") : t("report.review_revision")}
                        {s.latest_review.coach_feedback ? `: ${s.latest_review.coach_feedback}` : ""}
                      </Text>
                    ) : null}
                  </View>

                  {s.completed ? (
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: "#dcfce7", alignItems: "center", justifyContent: "center" }}>
                      <Ionicons name="checkmark" size={18} color="#15803d" />
                    </View>
                  ) : (
                    <Ionicons name="chevron-forward" size={20} color={isDark ? "#9ca3af" : "#6b7280"} />
                  )}
                </TouchableOpacity>
              )
            })}
          </View>
        )
      })}

      {schedules.length === 0 ? (
        <View className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-6 items-center">
          <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 14 }}>
            {t("program.no_schedule")}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  )
}
