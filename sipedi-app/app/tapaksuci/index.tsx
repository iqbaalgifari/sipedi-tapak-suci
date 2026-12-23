import { View, Text, ScrollView, TouchableOpacity, useColorScheme, Image } from 'react-native'
import React, { useCallback, useState } from 'react'
import { Ionicons } from '@expo/vector-icons'
import { useTranslation } from 'react-i18next'
import { useFocusEffect, useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { MartialArtRepository } from '@/repository/user/MartialArtRepository'
import ScreenLoader from '@/components/ui/utils/ScreenLoader'
import ContinueTrainingCard from '@/components/ui/home/ContinueTrainingCard'
import StatsRow from '@/components/ui/home/Statsrow'
import { useUnreadCount, refreshUnreadCount } from '@/hooks/useUnreadCount'
import { AuthRepository } from '@/repository/auth/AuthRepository'

type RootStackParamList = {
  "training-catalog": undefined
  "search-training": undefined
  "unfinished-training": undefined
  "notifications": undefined
  "program-list": undefined
  "program-detail": { programId: string }
  "exercise-list": {
    trainingId: string
    programId?: string
    programScheduleId?: string
    trainingImage?: string | null
    trainingName?: string
    estimatedMinutes?: number | null
  }
}

const martialArtRepository = new MartialArtRepository()
const authRepository = new AuthRepository()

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

const HomeScreen = () => {
  const colorScheme = useColorScheme()
  const isDark = colorScheme === "dark"
  const { t } = useTranslation()
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>()
  const [profile, setProfile] = useState<any>(null)
  const [inProgressTraining, setInProgressTraining] = useState<any>(null)
  const [stats, setStats] = useState({ streak: 0, weekly_minutes: 0 })
  const [todaySchedules, setTodaySchedules] = useState<any[]>([])
  const [myPrograms, setMyPrograms] = useState<any[]>([])
  const unreadCount = useUnreadCount()
  const [screenLoading, setScreenLoading] = useState(true)

  const isSunday = new Date().getDay() === 0

  useFocusEffect(
    useCallback(() => {
      loadHome()
      getUserProfile()
    }, [])
  )

  const getUserProfile = async () => {
    try {
      const response = await authRepository.GetProfile()
      if (response.status === 200) {
        setProfile(response.data)
      }
    } catch (error: any) {
      console.error('Error profile:', error)
    }
  }

  const loadHome = async () => {
    try {
      refreshUnreadCount()

      const [progressRes, statsRes, schedulesRes, programsRes] = await Promise.allSettled([
        martialArtRepository.GetInProgressTraining(),
        martialArtRepository.GetHomeStats(),
        martialArtRepository.GetMyTodaySchedules(),
        martialArtRepository.GetMyPrograms(),
      ])

      if (progressRes.status === "fulfilled" && progressRes.value?.status === 200) {
        setInProgressTraining(progressRes.value.data)
      }
      if (statsRes.status === "fulfilled" && statsRes.value?.status === 200) {
        setStats(statsRes.value.data)
      }
      if (schedulesRes.status === "fulfilled" && schedulesRes.value?.status === 200) {
        setTodaySchedules(schedulesRes.value.data ?? [])
      }
      if (programsRes.status === "fulfilled" && programsRes.value?.status === 200) {
        setMyPrograms(programsRes.value.data ?? [])
      }
    } finally {
      setScreenLoading(false)
    }
  }

  return (
    <>
      <View className="flex-row absolute z-10 bg-white dark:bg-black w-full justify-between items-center px-5 py-4">
        <View>
          <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 14 }}>
            {t("home.greeting")} {profile?.username}
          </Text>
          <Text className="uppercase text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 20 }}>
            {t("tapaksuci.home_workout")}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => navigation.navigate("notifications")}
          accessibilityLabel={t("home.notifications")}
          className="w-11 h-11 rounded-full bg-gray-100 dark:bg-neutral-900 items-center justify-center"
        >
          {unreadCount > 0 ? (
            <View
              className="absolute z-10 bg-blue-600 items-center justify-center"
              style={{ top: 0, right: 0, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9 }}
            >
              <Text className="text-white" style={{ fontFamily: "Jost-Bold", fontSize: 10 }}>
                {unreadCount > 9 ? "9+" : unreadCount}
              </Text>
            </View>
          ) : null}
          <Ionicons name="notifications-outline" size={22} color={isDark ? "white" : "black"} />
        </TouchableOpacity>
      </View>

      {screenLoading ? (
        <ScreenLoader screenLoading={screenLoading} />
      ) : (
        <ScrollView
          style={{ backgroundColor: isDark ? "black" : "white" }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 18, paddingBottom: 120, paddingTop: 84 }}
        >
          {/* Search bar */}
          <View style={{ paddingHorizontal: 12 }}>
            <TouchableOpacity
              onPress={() => navigation.navigate("search-training")}
              className="w-full p-4 bg-gray-100 dark:bg-neutral-900 rounded-full flex-row justify-start items-center gap-x-3"
            >
              <Ionicons name="search-outline" size={22} color={isDark ? "#d1d5db" : "#6b7280"} />
              <Text className="text-gray-500 dark:text-gray-300" style={{ fontFamily: "Jost" }}>
                {t("home.search_trainings")}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Lanjutkan latihan */}
          {inProgressTraining ? (
            <ContinueTrainingCard
              training={inProgressTraining}
              onPress={() => navigation.navigate("unfinished-training")}
            />
          ) : null}

          {/* Streak & menit minggu ini */}
          <StatsRow streak={stats.streak} weeklyMinutes={stats.weekly_minutes} />

          {/* Jadwal Latihan Hari Ini */}
          <View style={{ paddingHorizontal: 12, gap: 10 }}>
            <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
              {t("home.today_schedule")}
            </Text>

            {isSunday ? (
              <View className="bg-amber-50 dark:bg-neutral-900 rounded-2xl p-4 flex-row items-center" style={{ gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: "#fef3c7", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="sunny-outline" size={22} color="#d97706" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
                    {t("home.sunday_holiday")}
                  </Text>
                  <Text className="text-gray-600 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 13 }}>
                    {t("home.sunday_holiday_desc")}
                  </Text>
                </View>
              </View>
            ) : todaySchedules.length === 0 ? (
              <View className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4 flex-row items-center" style={{ gap: 10 }}>
                <Ionicons name="calendar-outline" size={20} color={isDark ? "#9ca3af" : "#6b7280"} />
                <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 14 }}>
                  {t("home.no_schedule_today")}
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {todaySchedules.map((s: any) => {
                  const slotStyle = SLOT_COLORS[s.slot] ?? SLOT_COLORS.Pagi
                  const training = s.training
                  return (
                    <TouchableOpacity
                      key={s.id}
                      activeOpacity={0.85}
                      disabled={!training}
                      onPress={() => {
                        if (!training) return
                        navigation.navigate("exercise-list", {
                          trainingId: training.id,
                          programId: s.program_id,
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
                        <View className="flex-row items-center" style={{ gap: 6 }}>
                          <View style={{ backgroundColor: slotStyle.bg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 100 }}>
                            <Text style={{ fontFamily: "Jost-Bold", fontSize: 11, color: slotStyle.text }}>{s.slot}</Text>
                          </View>
                          <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost-Medium", fontSize: 12 }}>
                            {s.start_time} - {s.end_time} WIB
                          </Text>
                        </View>

                        <Text numberOfLines={1} className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
                          {training?.training_name ?? "Sesi Latihan"}
                        </Text>
                        {s.session_focus ? (
                          <Text numberOfLines={1} className="text-blue-600 dark:text-blue-400" style={{ fontFamily: "Jost-Medium", fontSize: 12 }}>
                            {t("program.focus_label")}: {s.session_focus}
                          </Text>
                        ) : null}
                        <Text numberOfLines={1} className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
                          {s.program_name}
                          {s.class_name ? ` • ${s.class_name}` : ""}
                          {s.age_group_name ? ` (${s.age_group_name})` : ""}
                          {s.weight_class_name ? ` • ${s.weight_class_name}` : ""}
                          {s.seni_category_name ? ` • ${s.seni_category_name}` : ""}
                        </Text>
                        {s.notes ? (
                          <Text numberOfLines={1} className="text-gray-600 dark:text-gray-300" style={{ fontFamily: "Jost", fontSize: 11 }}>
                            {t("program.instruction_label")}: {s.notes}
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
            )}
          </View>

          {/* Program Pelatihan Saya */}
          <View style={{ paddingHorizontal: 12, gap: 10 }}>
            <View className="flex-row justify-between items-center">
              <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
                {t("home.my_programs")}
              </Text>
              {myPrograms.length > 0 ? (
                <TouchableOpacity onPress={() => navigation.navigate("program-list")}>
                  <Text className="text-blue-600 dark:text-blue-400" style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                    {t("home.see_all")}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {myPrograms.length === 0 ? (
              <View className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4">
                <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 14 }}>
                  {t("home.no_programs")}
                </Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {myPrograms.slice(0, 3).map((prog: any) => (
                  <TouchableOpacity
                    key={prog.id}
                    activeOpacity={0.85}
                    onPress={() => navigation.navigate("program-detail", { programId: prog.id })}
                    className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4 flex-row items-center justify-between"
                  >
                    <View style={{ flex: 1, gap: 4, paddingRight: 10 }}>
                      <View className="flex-row items-center" style={{ gap: 6 }}>
                        <View style={{ backgroundColor: isDark ? "#1e3a8a" : "#dbeafe", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 100 }}>
                          <Text style={{ fontFamily: "Jost-Bold", fontSize: 11, color: isDark ? "#93c5fd" : "#1d4ed8" }}>
                            {PERIOD_LABEL[prog.period_type] ?? prog.period_type}
                          </Text>
                        </View>
                        {prog.class?.class_name ? (
                          <Text numberOfLines={1} className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12, flexShrink: 1 }}>
                            {prog.class.class_name} ({prog.class.class_type})
                            {prog.age_group?.age_group_name ? ` • ${prog.age_group.age_group_name}` : ""}
                            {prog.weight_class?.weight_class_name ? ` • ${prog.weight_class.weight_class_name}` : ""}
                            {prog.seni_category?.category_name ? ` • ${prog.seni_category.category_name}` : ""}
                          </Text>
                        ) : null}
                      </View>
                      <Text numberOfLines={1} className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
                        {prog.program_name}
                      </Text>
                      <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
                        {prog.start_date} s/d {prog.end_date} • {t("program.sessions_count", { count: prog.total_schedules ?? 0 })}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={20} color={isDark ? "#9ca3af" : "#6b7280"} />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {/* Materi Latihan Mandiri dari Pelatih */}
          <View style={{ paddingHorizontal: 12 }}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate("training-catalog")}
              className="bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4 flex-row items-center justify-between"
            >
              <View style={{ flex: 1, gap: 2, paddingRight: 10 }}>
                <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
                  {t("home.featured_trainings")}
                </Text>
                <Text className="text-gray-500 dark:text-gray-400" style={{ fontFamily: "Jost", fontSize: 12 }}>
                  {t("home.view_all_trainings")}
                </Text>
              </View>
              <Ionicons name="barbell-outline" size={22} color={isDark ? "#93c5fd" : "#2563eb"} />
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}
    </>
  )
}

export default HomeScreen
