import { View, Text, ScrollView, TouchableOpacity, useColorScheme, Image, Modal } from "react-native"
import React, { useCallback, useRef, useState } from "react"
import { Calendar, LocaleConfig } from "react-native-calendars"
import { StackActions, useFocusEffect, useNavigation } from "@react-navigation/native"
import { useTranslation } from "react-i18next"
import { Ionicons } from "@expo/vector-icons"
import { useVideoPlayer, VideoView } from "expo-video"
import { MartialArtRepository } from "@/repository/user/MartialArtRepository"
import FooterLoader from "../utils/FooterLoader"

const ProofVideoPlayer = ({ uri }: { uri: string }) => {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false
    p.staysActiveInBackground = false
  })
  return <VideoView player={player} style={{ width: "100%", aspectRatio: 16 / 10, borderRadius: 16, backgroundColor: "#000000" }} allowsFullscreen allowsPictureInPicture />
}

const martialArtRepository = new MartialArtRepository()

LocaleConfig.locales.id = {
  monthNames: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
  monthNamesShort: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  dayNames: ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"],
  dayNamesShort: ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"],
  today: "Hari ini",
}
LocaleConfig.defaultLocale = "id"

const pad = (n: number) => String(n).padStart(2, "0")
const toDateString = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const formatTime = (iso: string) => {
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const formatDayLabel = (dateString: string) => {
  const [y, m, d] = dateString.split("-").map(Number)
  const locale = LocaleConfig.locales.id
  return `${locale.dayNames[new Date(y, m - 1, d).getDay()]}, ${d} ${locale.monthNamesShort[m - 1]}`
}
const minutesOf = (seconds?: number) => (seconds && seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0)

const StatCard = ({ value, label }: { value: number | string; label: string }) => (
  <View className="flex-1 bg-gray-100 dark:bg-neutral-900 rounded-2xl p-3" style={{ gap: 2 }}>
    <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 24 }}>{value}</Text>
    <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>{label}</Text>
  </View>
)

type DayCellProps = {
  date: { dateString: string; day: number }
  state?: string
  selected: boolean
  today: boolean
  count: number
  isDark: boolean
  onPress: (date: any) => void
}

const DayCell = ({ date, state, selected, today, count, isDark, onPress }: DayCellProps) => {
  const disabled = state === "disabled"
  return (
    <TouchableOpacity
      disabled={disabled}
      onPress={() => onPress(date)}
      activeOpacity={0.7}
      style={{ height: 42, width: 40, alignItems: "center", justifyContent: "center" }}
    >
      <View style={{
        width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center",
        backgroundColor: selected ? "#2563eb" : "transparent",
        borderWidth: today && !selected ? 1.5 : 0,
        borderColor: isDark ? "#ffffff" : "#000000",
      }}>
        <Text style={{
          fontFamily: selected || today ? "Jost-Bold" : "Jost", fontSize: 15,
          color: selected ? "#ffffff" : disabled ? (isDark ? "#6b7280" : "#d1d5db") : isDark ? "#ffffff" : "#000000",
        }}>
          {date.day}
        </Text>
      </View>
      <View style={{ width: 4, height: 4, borderRadius: 2, marginTop: 2, backgroundColor: count > 0 && !disabled ? "#3b82f6" : "transparent" }} />
    </TouchableOpacity>
  )
}

const REVIEW_BADGE: Record<string, { bg: string; text: string; key: string }> = {
  Approved: { bg: "#dcfce7", text: "#15803d", key: "report.review_approved" },
  NeedsRevision: { bg: "#fef3c7", text: "#b45309", key: "report.review_revision" },
  Pending: { bg: "#e5e7eb", text: "#4b5563", key: "report.review_pending" },
}

const SessionCard = ({ ft, onPress, t }: { ft: any; onPress: () => void; t: any }) => {
  const minutes = minutesOf(ft.duration_seconds)
  const review = REVIEW_BADGE[ft.review_status ?? "Pending"] ?? REVIEW_BADGE.Pending
  const hasProof = Boolean(ft.proof_image_url || ft.proof_video_url)

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      className="flex-row items-center bg-gray-100 dark:bg-neutral-900 rounded-2xl p-3"
      style={{ gap: 12 }}
    >
      {ft.training_image ? (
        <Image source={{ uri: ft.training_image }} style={{ width: 60, height: 60, borderRadius: 12, backgroundColor: "#27272a" }} />
      ) : (
        <View style={{ width: 60, height: 60, borderRadius: 12, backgroundColor: "#2563eb" }} />
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <View className="flex-row items-center flex-wrap" style={{ gap: 6 }}>
          <View style={{ backgroundColor: review.bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 100 }}>
            <Text style={{ fontFamily: "Jost-Bold", fontSize: 10, color: review.text }}>{t(review.key)}</Text>
          </View>
          {hasProof ? (
            <View style={{ backgroundColor: "#dbeafe", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 100 }}>
              <Text style={{ fontFamily: "Jost-Medium", fontSize: 10, color: "#1d4ed8" }}>Ada Bukti</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
          {ft.training_name}
        </Text>
        <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 13 }}>
          {formatTime(ft.createdAt)}{minutes > 0 ? ` • ${minutes} ${t("exercise_list.mins")}` : ""}
        </Text>
        {ft.athlete_notes ? (
          <Text numberOfLines={2} className="text-gray-600 dark:text-gray-300" style={{ fontFamily: "Jost", fontSize: 12 }}>
            {t("report.athlete_notes")}: “{ft.athlete_notes}”
          </Text>
        ) : null}
        {ft.coach_feedback ? (
          <Text numberOfLines={2} className="text-amber-700 dark:text-amber-300" style={{ fontFamily: "Jost", fontSize: 12 }}>
            {t("report.coach_feedback")}: “{ft.coach_feedback}”
          </Text>
        ) : null}
      </View>
      <Ionicons name="checkmark-circle" size={20} color="#16a34a" />
    </TouchableOpacity>
  )
}

const EMPTY_OVERVIEW = { summary: { sessions: 0, minutes: 0, active_days: 0 }, days: {} as Record<string, number> }

export default function TrainingReport() {
  const colorScheme = useColorScheme()
  const isDark = colorScheme === "dark"
  const { t } = useTranslation()
  const navigation = useNavigation<any>()

  const todayStr = toDateString(new Date())
  const [selectedDate, setSelectedDate] = useState(todayStr)
  const [visibleMonth, setVisibleMonth] = useState(todayStr.slice(0, 7))
  const [overview, setOverview] = useState(EMPTY_OVERVIEW)
  const [sessions, setSessions] = useState<any[]>([])
  const [loadingSessions, setLoadingSessions] = useState(false)
  const [selectedSession, setSelectedSession] = useState<any | null>(null)

  const overviewReq = useRef(0)
  const sessionsReq = useRef(0)

  const loadOverview = async (month: string) => {
    const reqId = ++overviewReq.current
    try {
      const response = await martialArtRepository.GetReportOverview(month)
      if (reqId === overviewReq.current && response?.status === 200) {
        setOverview(response.data)
      }
    } catch (error: any) {
      console.error("Error", error)
    }
  }

  const loadSessions = async (date: string) => {
    const reqId = ++sessionsReq.current
    setLoadingSessions(true)
    try {
      const response = await martialArtRepository.GetAllFinishedTrainingByDate(date)
      if (reqId !== sessionsReq.current) return
      setSessions(response?.status === 200 ? response.data : [])
    } catch (error: any) {
      console.error("Error", error)
    } finally {
      if (reqId === sessionsReq.current) setLoadingSessions(false)
    }
  }

  useFocusEffect(useCallback(() => { loadOverview(visibleMonth) }, [visibleMonth]))
  useFocusEffect(useCallback(() => { loadSessions(selectedDate) }, [selectedDate]))

  const renderDay = useCallback(({ date, state }: any) => (
    <DayCell
      date={date}
      state={state}
      selected={date.dateString === selectedDate}
      today={date.dateString === todayStr}
      count={overview.days[date.dateString] ?? 0}
      isDark={isDark}
      onPress={(d) => setSelectedDate(d.dateString)}
    />
  ), [selectedDate, todayStr, overview.days, isDark])

  const dayMinutes = sessions.reduce((sum, s) => sum + minutesOf(s.duration_seconds), 0)
  const calendarBg = isDark ? "#171717" : "#f3f4f6"
  const textColor = isDark ? "#ffffff" : "#000000"

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={{ backgroundColor: isDark ? "black" : "white" }}
      contentContainerStyle={{ paddingBottom: 120, paddingHorizontal: 12, paddingTop: 12, gap: 14 }}
    >
      <View className="flex-row" style={{ gap: 10 }}>
        <StatCard value={overview.summary.sessions} label={t("report.sessions")} />
        <StatCard value={overview.summary.minutes} label={t("report.minutes")} />
        <StatCard value={overview.summary.active_days} label={t("report.active_days")} />
      </View>

      <View className="bg-gray-100 dark:bg-neutral-900 rounded-3xl" style={{ paddingBottom: 8, overflow: "hidden" }}>
        <Calendar
          key={`${colorScheme}-id`}
          current={`${visibleMonth}-01`}
          enableSwipeMonths
          dayComponent={renderDay}
          onMonthChange={(month: { dateString: string }) => {
            setOverview(EMPTY_OVERVIEW)
            setVisibleMonth(month.dateString.slice(0, 7))
          }}
          style={{ backgroundColor: calendarBg }}
          theme={{
            backgroundColor: calendarBg,
            calendarBackground: calendarBg,
            textSectionTitleColor: isDark ? "#a1a1aa" : "#6b7280",
            monthTextColor: textColor,
            arrowColor: textColor,
            textDayHeaderFontFamily: "Jost",
            textMonthFontFamily: "Jost-Bold",
            textDayHeaderFontSize: 13,
            textMonthFontSize: 18,
          }}
        />
      </View>

      <View className="flex-row justify-between items-baseline">
        <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
          {formatDayLabel(selectedDate)}
        </Text>
        {sessions.length > 0 ? (
          <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 13 }}>
            {t("report.day_summary", { sessions: sessions.length, minutes: dayMinutes })}
          </Text>
        ) : null}
      </View>

      {loadingSessions ? (
        <FooterLoader />
      ) : sessions.length > 0 ? (
        <View style={{ gap: 10 }}>
          {sessions.map((ft, idx) => (
            <SessionCard
              key={`${ft.id ?? ft.training_id}-${idx}`}
              ft={ft}
              t={t}
              onPress={() => setSelectedSession(ft)}
            />
          ))}
        </View>
      ) : (
        <View className="items-center" style={{ gap: 12, paddingVertical: 24 }}>
          <Ionicons name="barbell-outline" size={40} color={isDark ? "#6b7280" : "#9ca3af"} />
          <Text className="text-gray-500 dark:text-gray-300 text-center" style={{ fontFamily: "Jost", fontSize: 16 }}>
            {selectedDate === todayStr ? t("report.no_training_today") : t("report.no_training_this_day")}
          </Text>
          {selectedDate <= todayStr ? (
            <TouchableOpacity
              onPress={() => navigation.navigate("program-list")}
              className="bg-blue-600 dark:bg-white rounded-full"
              style={{ paddingHorizontal: 24, paddingVertical: 12 }}
            >
              <Text className="text-white dark:text-black" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
                {t("report.start_training")}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      <Modal
        visible={Boolean(selectedSession)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedSession(null)}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}>
          <View
            className="bg-white dark:bg-neutral-950 rounded-t-3xl"
            style={{ maxHeight: "88%", paddingHorizontal: 18, paddingTop: 18, paddingBottom: 28 }}
          >
            {selectedSession ? (
              <>
                <View className="flex-row items-start justify-between" style={{ gap: 12, marginBottom: 12 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text className="text-blue-600 dark:text-blue-400" style={{ fontFamily: "Jost-Bold", fontSize: 12 }}>
                      {t("report.detail_title")}
                    </Text>
                    <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 20 }}>
                      {selectedSession.training_name}
                    </Text>
                    <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 13 }}>
                      {formatTime(selectedSession.createdAt)}
                      {minutesOf(selectedSession.duration_seconds) > 0
                        ? ` • ${minutesOf(selectedSession.duration_seconds)} ${t("exercise_list.mins")}`
                        : ""}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedSession(null)}
                    className="bg-gray-100 dark:bg-neutral-800 rounded-full"
                    style={{ padding: 8 }}
                  >
                    <Ionicons name="close" size={20} color={isDark ? "#ffffff" : "#111827"} />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 16 }}>
                  {(() => {
                    const rev = REVIEW_BADGE[selectedSession.review_status ?? "Pending"] ?? REVIEW_BADGE.Pending
                    return (
                      <View className="flex-row items-center" style={{ gap: 8 }}>
                        <View style={{ backgroundColor: rev.bg, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 100 }}>
                          <Text style={{ fontFamily: "Jost-Bold", fontSize: 12, color: rev.text }}>{t(rev.key)}</Text>
                        </View>
                      </View>
                    )
                  })()}

                  {selectedSession.athlete_notes ? (
                    <View className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-3.5" style={{ gap: 4 }}>
                      <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost-Bold", fontSize: 12 }}>
                        {t("report.athlete_notes")}
                      </Text>
                      <Text className="text-black dark:text-white" style={{ fontFamily: "Jost", fontSize: 14 }}>
                        {selectedSession.athlete_notes}
                      </Text>
                    </View>
                  ) : null}

                  {selectedSession.coach_feedback ? (
                    <View className="bg-amber-50 dark:bg-neutral-900 rounded-2xl p-3.5" style={{ gap: 4 }}>
                      <Text className="text-amber-700 dark:text-amber-400" style={{ fontFamily: "Jost-Bold", fontSize: 12 }}>
                        {t("report.coach_feedback")}
                      </Text>
                      <Text className="text-black dark:text-white" style={{ fontFamily: "Jost", fontSize: 14 }}>
                        {selectedSession.coach_feedback}
                      </Text>
                    </View>
                  ) : null}

                  {selectedSession.proof_image_url ? (
                    <View style={{ gap: 6 }}>
                      <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 14 }}>
                        {t("report.proof_photo")}
                      </Text>
                      <Image
                        source={{ uri: selectedSession.proof_image_url }}
                        resizeMode="contain"
                        style={{ width: "100%", height: 240, borderRadius: 16, backgroundColor: isDark ? "#171717" : "#f3f4f6" }}
                      />
                    </View>
                  ) : null}

                  {selectedSession.proof_video_url ? (
                    <View style={{ gap: 6 }}>
                      <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 14 }}>
                        {t("report.proof_video")}
                      </Text>
                      <ProofVideoPlayer uri={selectedSession.proof_video_url} />
                    </View>
                  ) : null}

                  {!selectedSession.proof_image_url && !selectedSession.proof_video_url ? (
                    <View className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4 items-center">
                      <Text className="text-gray-500 dark:text-gray-400 text-center" style={{ fontFamily: "Jost", fontSize: 13 }}>
                        {t("report.no_proof")}
                      </Text>
                    </View>
                  ) : null}
                </ScrollView>

                <TouchableOpacity
                  onPress={() => {
                    const target = selectedSession
                    setSelectedSession(null)
                    navigation.dispatch(
                      StackActions.push("exercise-list", {
                        trainingId: target.training_id,
                        programId: target.program_id ?? undefined,
                        programScheduleId: target.program_schedule_id ?? undefined,
                        trainingImage: target.training_image,
                        trainingName: target.training_name,
                      })
                    )
                  }}
                  className="bg-blue-600 dark:bg-white rounded-full items-center"
                  style={{ paddingVertical: 14, marginTop: 8 }}
                >
                  <Text className="text-white dark:text-black" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
                    {selectedSession.review_status === "NeedsRevision"
                      ? t("report.reupload_exercise")
                      : t("report.open_exercise")}
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}
