import { View, Text, Dimensions, TouchableOpacity, StatusBar, useColorScheme, Animated, StyleSheet, Alert, Platform, Image, ScrollView, ActivityIndicator, TextInput } from 'react-native'
import React, { useEffect, useRef, useState } from 'react'
import * as ImagePicker from 'expo-image-picker'
import { MartialArtRepository } from '@/repository/user/MartialArtRepository'
import { useNavigation, useRoute } from '@react-navigation/native'
import { PublicRepository } from '@/repository/public/PublicRepository'
import { convertToCountdown } from '@/utils/TimeConverter'
import { Ionicons } from '@expo/vector-icons'
import { useKeepAwake } from "expo-keep-awake"
import * as NavigationBar from 'expo-navigation-bar'
import { CountdownCircleTimer } from 'react-native-countdown-circle-timer'
import { LinearGradient } from 'expo-linear-gradient'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useVideoPlayer, VideoView } from "expo-video"
import { useTranslation } from 'react-i18next'
import { useTrainingStopwatch } from '@/hooks/useTrainingStopwatch'
import ExerciseImage from '@/components/ui/ExerciseImage'
import { ShowToast } from '@/components/ui/utils/ShowToast'
import { appendMediaToFormData } from '@/utils/FormDataHelper'
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio'

type StartTrainingParams = {
  trainingId: string
  status: string
}

type RootStackParamsList = {
  "tapaksuci": undefined
}

const whistleSound = require('@/assets/sounds/whistle.mp3')

const martialArtRepository = new MartialArtRepository()
const publicRepository = new PublicRepository()
const { width } = Dimensions.get("screen")

const sortByName = (list: any[]) =>
  [...list].sort((a, b) => a.exercise_name.localeCompare(b.exercise_name))

const TutorialPlayer = ({ uri }: { uri: string }) => {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false
    p.staysActiveInBackground = false
  })
  return <VideoView player={player} style={{ width: '100%', aspectRatio: 16 / 12, borderRadius: 20 }} allowsFullscreen allowsPictureInPicture />
}

const TrainingNavigator = ({ exercise, currentIndex }: { exercise: any[]; currentIndex: number }) => (
  <View className="flex-row justify-center items-center" style={{ width }}>
    {exercise.map((ex: any, index: number) => {
      let backgroundColor = "transparent"
      if (index < currentIndex) backgroundColor = "blue"
      else if (index === currentIndex) backgroundColor = ex.status === "Completed" ? "blue" : "gray"
      return <View key={index} className="h-2 flex-1" style={{ backgroundColor }} />
    })}
  </View>
)

const FadeOverlay = ({ visible, children }: { visible: boolean; children: React.ReactNode }) => {
  const opacity = useRef(new Animated.Value(0)).current
  const [mounted, setMounted] = useState(visible)

  useEffect(() => {
    if (visible) {
      setMounted(true)
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }).start()
    } else {
      Animated.timing(opacity, { toValue: 0, duration: 500, useNativeDriver: true }).start(({ finished }) => {
        if (finished) setMounted(false)
      })
    }
  }, [visible])

  if (!mounted) return null

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity, zIndex: 50, elevation: 50 }]}>
      {children}
    </Animated.View>
  )
}

const StartTraining = () => {
  useKeepAwake()

  const route = useRoute()
  const { trainingId, status } = route.params as StartTrainingParams
  const [exercise, setExercise] = useState<any[]>([])
  const [timer, setTimer] = useState(true)
  const [timelapses, setTimelapses] = useState<number[]>([])
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0)
  const [modal, setModal] = useState(false)
  const [timerKey, setTimerKey] = useState(0)
  const [modalTutorial, setModalTutorial] = useState(false)
  const [restarting, setRestarting] = useState(false)
  const [restartCount, setRestartCount] = useState(0)
  const [paused, setPaused] = useState(false)
  const [showProofStep, setShowProofStep] = useState(false)
  const [proofPhoto, setProofPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null)
  const [proofVideo, setProofVideo] = useState<ImagePicker.ImagePickerAsset | null>(null)
  const [athleteNotes, setAthleteNotes] = useState("")
  const [submittingProof, setSubmittingProof] = useState(false)
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamsList>>()
  const colorScheme = useColorScheme()
  const isDark = colorScheme === "dark"
  const { t } = useTranslation()
  const restRemaining = useRef<number | null>(null)
  const finishing = useRef(false)
  const whistle = useAudioPlayer(whistleSound)

  const finishBreak = () => {
    try {
      whistle.seekTo(0)
      whistle.play()
    } catch (error) {
      console.error("Whistle error", error)
    }
    setTimer(false)
  }

  const { flush: flushTrainingTime } = useTrainingStopwatch(trainingId)

  useEffect(() => {
    if (status === "start") {
      getExercises()
    } else {
      getInProgressExercise()
    }

    setAudioModeAsync({ playsInSilentMode: true }).catch(() => {})

    if (Platform.OS === "android") {
      NavigationBar.setVisibilityAsync("hidden").catch(() => {})
      NavigationBar.setBehaviorAsync('overlay-swipe').catch(() => {})
    }
    if (Platform.OS !== "web") {
      StatusBar.setHidden(true)
    }

    return () => {
      if (Platform.OS === "android") {
        NavigationBar.setVisibilityAsync("visible").catch(() => {})
      }
      if (Platform.OS !== "web") {
        StatusBar.setHidden(false)
      }
    }
  }, [])

  const getExercises = async () => {
    try {
      const response = await publicRepository.GetExercisesByTraining(trainingId)
      const sorted = sortByName(response.data ?? [])
      setExercise(sorted)
      setTimelapses(sorted.map(() => 30))
    } catch (error: any) {
      console.error("Error", error)
    }
  }

  const getInProgressExercise = async () => {
    try {
      const response = await martialArtRepository.GetInProgressExercise()
      const rows = response.data ?? []

      if (rows.length === 0) {
        navigation.replace("tapaksuci")
        return
      }

      const sorted = sortByName(rows)
      const index = sorted.findIndex((ex: any) => ex.status === "In progress")
      setExercise(sorted)
      if (index === -1 && sorted.every((ex: any) => ex.status === "Completed")) {
        setCurrentExerciseIndex(sorted.length - 1)
        setTimer(false)
        setShowProofStep(true)
      } else {
        setCurrentExerciseIndex(Math.max(index, 0))
      }
      setTimelapses(sorted.map(() => 30))
    } catch (error: any) {
      console.error("Error", error)
    }
  }

  const checkCompletionStatus = async () => {
    try {
      await martialArtRepository.CheckCompletionStatus(trainingId)
    } catch (error: unknown) {
      console.error("Error :", error)
    }
  }

  const goToNextOrFinish = () => {
    if (currentExerciseIndex < exercise.length - 1) {
      const nextIndex = currentExerciseIndex + 1
      setCurrentExerciseIndex(nextIndex)
      restRemaining.current = null
      setPaused(false)
      setTimelapses((prev) => prev.map((value, idx) => (idx === nextIndex ? 30 : value)))
      setTimerKey((prev) => prev + 1)
      setTimer(true)
    } else {
      setPaused(true)
      setTimer(false)
      setShowProofStep(true)
    }
  }

  const pickProofMedia = async (kind: "photo" | "video", source: "library" | "camera") => {
    try {
      if (source === "camera") {
        const camPerm = await ImagePicker.requestCameraPermissionsAsync()
        if (!camPerm.granted) {
          ShowToast("error", "Izin Diperlukan", "Aplikasi memerlukan akses kamera untuk mengambil bukti latihan.")
          return
        }
      } else {
        const libPerm = await ImagePicker.requestMediaLibraryPermissionsAsync()
        if (!libPerm.granted) {
          ShowToast("error", "Izin Diperlukan", "Aplikasi memerlukan akses galeri untuk memilih bukti latihan.")
          return
        }
      }

      const options: ImagePicker.ImagePickerOptions =
        kind === "photo"
          ? { mediaTypes: ["images"], quality: 0.75 }
          : { mediaTypes: ["videos"], videoMaxDuration: 60 }

      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync(options)
          : await ImagePicker.launchImageLibraryAsync(options)

      if (result.canceled || !result.assets?.[0]) return
      const asset = result.assets[0]
      const byteSize = asset.fileSize ?? (asset as any).file?.size ?? 0

      if (kind === "photo") {
        if (byteSize > 10 * 1024 * 1024) {
          ShowToast("error", t("toast.error"), "Ukuran foto bukti maksimal 10 MB.")
          return
        }
        setProofPhoto(asset)
      } else {
        if (byteSize > 50 * 1024 * 1024) {
          ShowToast("error", t("toast.error"), "Ukuran video bukti maksimal 50 MB.")
          return
        }
        setProofVideo(asset)
      }
    } catch (error: any) {
      ShowToast("error", t("toast.error"), error?.message || "Gagal memilih file bukti latihan.")
    }
  }

  const handleCompleteTraining = async (withProof: boolean) => {
    if (submittingProof) return
    setSubmittingProof(true)
    try {
      await flushTrainingTime()

      const trimmedNotes = athleteNotes.trim()
      let payload: FormData | { athlete_notes?: string } | undefined
      if (withProof && (proofPhoto || proofVideo)) {
        const fd = new FormData()
        if (proofPhoto) {
          await appendMediaToFormData(fd, "photo", proofPhoto, "bukti-latihan.jpg", "image/jpeg")
        }
        if (proofVideo) {
          await appendMediaToFormData(fd, "video", proofVideo, "bukti-latihan.mp4", "video/mp4")
        }
        if (trimmedNotes) {
          fd.append("athlete_notes", trimmedNotes)
        }
        payload = fd
      } else if (trimmedNotes) {
        payload = { athlete_notes: trimmedNotes }
      }

      await martialArtRepository.CompleteTraining(trainingId, payload)
      navigation.reset({
        index: 0,
        routes: [
          {
            name: "finished-training" as never,
            params: { trainingId } as never,
          },
        ],
      })
    } catch (error: any) {
      const msg = typeof error === "string" ? error : error?.message || "Gagal mengirim bukti latihan."
      ShowToast("error", t("toast.error"), msg)
    } finally {
      setSubmittingProof(false)
    }
  }

  const handlePrevious = () => {
    if (currentExerciseIndex === 0 || finishing.current) return
    setCurrentExerciseIndex(currentExerciseIndex - 1)
    restRemaining.current = null
    setPaused(false)
    setTimer(false)
  }

  const handleFinishExercise = async () => {
    const currentExercise = exercise[currentExerciseIndex]
    if (!currentExercise || finishing.current) return
    finishing.current = true

    try {
      const isLast = currentExerciseIndex >= exercise.length - 1
      if (currentExercise.status === "Completed") {
        goToNextOrFinish()
        return
      }

      await flushTrainingTime()

      const exerciseId = status === "start" ? currentExercise.id : currentExercise.exercise_id
      const response = await martialArtRepository.FinishExercise(exerciseId)

      if (response.status === 201) {
        setExercise((prev: any[]) =>
          prev.map((ex, idx) => (idx === currentExerciseIndex ? { ...ex, status: "Completed" } : ex))
        )

        goToNextOrFinish()
        if (!isLast) {
          checkCompletionStatus()
        }
      }
    } catch (error: any) {
      console.error("Error", error)
    } finally {
      finishing.current = false
    }
  }

  const handleRestart = async () => {
    if (restarting) return
    setRestarting(true)
    try {
      await flushTrainingTime()
      await martialArtRepository.RestartTraining()

      setExercise((prev: any[]) => prev.map((ex) => ({ ...ex, status: "In progress" })))
      setTimelapses((prev) => prev.map(() => 30))
      setCurrentExerciseIndex(0)
      restRemaining.current = null
      setPaused(false)
      setShowProofStep(false)
      setProofPhoto(null)
      setProofVideo(null)
      setTimerKey((prev) => prev + 1)
      setRestartCount((prev) => prev + 1)
      setModal(false)
      setTimer(true)
    } catch (error: any) {
      console.error("Error", error)
      Alert.alert(t("toast.error"), typeof error === "string" ? error : "Gagal memulai ulang latihan.")
    } finally {
      setRestarting(false)
    }
  }

  const confirmRestart = () => {
    Alert.alert(t("start_training.restart_title"), t("start_training.restart_message"), [
      { text: t("settings.cancel"), style: "cancel" },
      { text: t("start_training.restart"), style: "destructive", onPress: handleRestart },
    ])
  }

  const renderExerciseInfo = () => {
    const e = exercise[currentExerciseIndex]
    if (!e) return null

    const isDuration = e.repetition == null && e.distance == null
    const isFirst = currentExerciseIndex === 0
    const sideButtonBg = isDark ? "#262626" : "#f3f4f6"
    const sideIconColor = isDark ? "white" : "black"
    const mainButtonBg = isDark ? "white" : "blue"
    const mainIconColor = isDark ? "black" : "white"
    const hasProof = Boolean(proofPhoto || proofVideo)

    return (
      <>
        <FadeOverlay visible={showProofStep}>
          <View className='flex-1 w-full h-full bg-white dark:bg-black'>
            <ScrollView
              contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 56, paddingBottom: 150, gap: 20 }}
              showsVerticalScrollIndicator={false}
            >
              <View style={{ alignItems: "center", gap: 10 }}>
                <View
                  style={{
                    width: 68,
                    height: 68,
                    borderRadius: 34,
                    backgroundColor: isDark ? "#172554" : "#dbeafe",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name='shield-checkmark' size={34} color='#2563eb' />
                </View>
                <Text className='text-black dark:text-white text-center' style={{ fontFamily: "Jost-Bold", fontSize: 24 }}>
                  {t("start_training.proof_title")}
                </Text>
                <Text className='text-gray-500 dark:text-gray-400 text-center' style={{ fontFamily: "Jost", fontSize: 14, lineHeight: 20 }}>
                  {t("start_training.proof_subtitle")}
                </Text>
              </View>

              {/* Bukti Foto (Opsional) */}
              <View
                className='bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4'
                style={{ gap: 12 }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Ionicons name='image-outline' size={20} color='#2563eb' />
                    <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
                      Foto Latihan
                    </Text>
                  </View>
                  <Text className='text-gray-500 dark:text-gray-400' style={{ fontFamily: "Jost", fontSize: 12 }}>
                    Opsional • Maks 10 MB
                  </Text>
                </View>

                {proofPhoto ? (
                  <View style={{ gap: 10 }}>
                    <Image
                      source={{ uri: proofPhoto.uri }}
                      resizeMode='cover'
                      style={{ width: "100%", height: 190, borderRadius: 14, backgroundColor: "#27272a" }}
                    />
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <TouchableOpacity
                        disabled={submittingProof}
                        onPress={() => pickProofMedia("photo", "library")}
                        style={{ flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: isDark ? "#262626" : "#ffffff", alignItems: "center" }}
                      >
                        <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                          {t("start_training.replace")}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={submittingProof}
                        onPress={() => setProofPhoto(null)}
                        style={{ flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: "#fee2e2", alignItems: "center" }}
                      >
                        <Text style={{ fontFamily: "Jost-Medium", fontSize: 14, color: "#dc2626" }}>
                          {t("start_training.remove")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <TouchableOpacity
                      disabled={submittingProof}
                      onPress={() => pickProofMedia("photo", "library")}
                      style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: isDark ? "#262626" : "#ffffff" }}
                    >
                      <Ionicons name='images-outline' size={18} color={isDark ? "#ffffff" : "#2563eb"} />
                      <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                        {t("start_training.add_photo")}
                      </Text>
                    </TouchableOpacity>
                    {Platform.OS !== "web" ? (
                      <TouchableOpacity
                        disabled={submittingProof}
                        onPress={() => pickProofMedia("photo", "camera")}
                        style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: isDark ? "#262626" : "#ffffff" }}
                      >
                        <Ionicons name='camera-outline' size={18} color={isDark ? "#ffffff" : "#2563eb"} />
                        <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                          {t("start_training.take_photo")}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}
              </View>

              {/* Bukti Video (Opsional) */}
              <View
                className='bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4'
                style={{ gap: 12 }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Ionicons name='videocam-outline' size={20} color='#2563eb' />
                    <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
                      Video Latihan
                    </Text>
                  </View>
                  <Text className='text-gray-500 dark:text-gray-400' style={{ fontFamily: "Jost", fontSize: 12 }}>
                    Opsional • Maks 50 MB
                  </Text>
                </View>

                {proofVideo ? (
                  <View style={{ gap: 10 }}>
                    <TutorialPlayer uri={proofVideo.uri} />
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <TouchableOpacity
                        disabled={submittingProof}
                        onPress={() => pickProofMedia("video", "library")}
                        style={{ flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: isDark ? "#262626" : "#ffffff", alignItems: "center" }}
                      >
                        <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                          {t("start_training.replace")}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={submittingProof}
                        onPress={() => setProofVideo(null)}
                        style={{ flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: "#fee2e2", alignItems: "center" }}
                      >
                        <Text style={{ fontFamily: "Jost-Medium", fontSize: 14, color: "#dc2626" }}>
                          {t("start_training.remove")}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <TouchableOpacity
                      disabled={submittingProof}
                      onPress={() => pickProofMedia("video", "library")}
                      style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: isDark ? "#262626" : "#ffffff" }}
                    >
                      <Ionicons name='film-outline' size={18} color={isDark ? "#ffffff" : "#2563eb"} />
                      <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                        {t("start_training.add_video")}
                      </Text>
                    </TouchableOpacity>
                    {Platform.OS !== "web" ? (
                      <TouchableOpacity
                        disabled={submittingProof}
                        onPress={() => pickProofMedia("video", "camera")}
                        style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12, borderRadius: 12, backgroundColor: isDark ? "#262626" : "#ffffff" }}
                      >
                        <Ionicons name='videocam-outline' size={18} color={isDark ? "#ffffff" : "#2563eb"} />
                        <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                          {t("start_training.record_video")}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}
              </View>

              {/* Catatan / Kendala Atlet (Opsional) */}
              <View
                className='bg-gray-100 dark:bg-neutral-900 rounded-2xl p-4'
                style={{ gap: 10 }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Ionicons name='document-text-outline' size={20} color='#2563eb' />
                    <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
                      {t("start_training.notes_title")}
                    </Text>
                  </View>
                  <Text className='text-gray-500 dark:text-gray-400' style={{ fontFamily: "Jost", fontSize: 12 }}>
                    Opsional
                  </Text>
                </View>

                <TextInput
                  multiline
                  numberOfLines={3}
                  maxLength={1000}
                  value={athleteNotes}
                  onChangeText={setAthleteNotes}
                  placeholder={t("start_training.notes_placeholder")}
                  placeholderTextColor={isDark ? "#737373" : "#9ca3af"}
                  editable={!submittingProof}
                  className='text-black dark:text-white bg-white dark:bg-neutral-800 rounded-xl p-3'
                  style={{
                    fontFamily: "Jost",
                    fontSize: 14,
                    minHeight: 84,
                    textAlignVertical: "top",
                  }}
                />
              </View>
            </ScrollView>

            <View
              className='bg-white dark:bg-black border-t border-gray-100 dark:border-neutral-900'
              style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingVertical: 16, gap: 10 }}
            >
              <TouchableOpacity
                disabled={submittingProof}
                onPress={() => handleCompleteTraining(true)}
                style={{
                  backgroundColor: isDark ? "#ffffff" : "#2563eb",
                  paddingVertical: 15,
                  borderRadius: 999,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  opacity: submittingProof ? 0.75 : 1,
                }}
              >
                {submittingProof ? (
                  <ActivityIndicator size='small' color={isDark ? "#000000" : "#ffffff"} />
                ) : null}
                <Text style={{ fontFamily: "Jost-Bold", fontSize: 16, color: isDark ? "#000000" : "#ffffff" }}>
                  {submittingProof
                    ? t("start_training.uploading_proof")
                    : hasProof
                    ? t("start_training.submit_with_proof")
                    : t("start_training.finish_training")}
                </Text>
              </TouchableOpacity>

              {hasProof ? (
                <TouchableOpacity
                  disabled={submittingProof}
                  onPress={() => handleCompleteTraining(false)}
                  style={{ paddingVertical: 10, alignItems: "center" }}
                >
                  <Text className='text-gray-500 dark:text-gray-400' style={{ fontFamily: "Jost-Medium", fontSize: 14 }}>
                    {t("start_training.skip_and_finish")}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        </FadeOverlay>

        <FadeOverlay visible={modal}>
          <LinearGradient
            colors={
              isDark
                ? ['rgba(1, 1, 1, 1)', 'rgba(1, 1, 1, 1)', 'rgba(1, 1, 1, 0.7)']
                : ['rgba(255, 255, 255, 1)', 'rgba(255, 255, 255, 1)', 'rgba(255, 255, 255, 0.7)']
            }
            start={{ x: 0, y: 1 }}
            end={{ x: 0, y: 0 }}
            style={{ width: "100%", height: "100%", flexDirection: "column", justifyContent: "flex-end", paddingHorizontal: 4 }}
          >
            <View className='flex-col justify-between items-center h-[60%]'>
              <View className='flex-col items-center justify-center gap-y-6'>
                <View className='bg-white dark:bg-neutral-900 p-4 rounded-full border-[6px] dark:border-black border-slate-100'>
                  <Ionicons name='fitness' size={40} color={isDark ? "white" : "black"} />
                </View>
                <Text className="text-black dark:text-white text-center" style={{ fontFamily: "Jost-Bold", fontSize: 30 }}>
                  {t("start_training.great_start_result_will_follow")}
                </Text>
              </View>
              <View className='flex-col max-w-xs w-full items-center justify-center gap-y-1.5 pb-6'>
                <TouchableOpacity
                  style={{ backgroundColor: isDark ? "white" : "blue", paddingVertical: 16, borderRadius: 100, width: "100%" }}
                  onPress={() => setModal(!modal)}
                >
                  <Text className='text-white dark:text-black text-center' style={{ fontFamily: "Jost-Extrabold", fontSize: 16 }}>
                    {t("start_training.keep_exercising")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={{ paddingVertical: 16, borderRadius: 100, width: "100%" }} disabled={restarting} onPress={confirmRestart}>
                  <Text className='text-blue-500 text-center' style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
                    {t("start_training.restart")}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={{ paddingVertical: 16, borderRadius: 100, width: "100%" }} onPress={() => navigation.replace("tapaksuci")}>
                  <Text className='text-black dark:text-white underline text-center' style={{ fontFamily: "Jost", fontSize: 16 }}>
                    {t("start_training.do_it_later")}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </LinearGradient>
        </FadeOverlay>

        <FadeOverlay visible={modalTutorial}>
          <View className='w-full h-full flex-col justify-between px-4 bg-white dark:bg-black'>
            <View className='flex-col w-full items-center pt-20'>
              <View className='flex-col items-center w-full justify-center gap-y-6'>
                <View className='flex-col items-start w-full justify-center gap-y-2'>
                  <Text className="text-blue-700 uppercase" style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
                    {t("start_training.tutorial_video")}
                  </Text>
                  <Text className="text-black dark:text-white text-center" style={{ fontFamily: "Jost-Bold", fontSize: 30 }}>
                    {e.exercise_name}
                  </Text>
                </View>
                {modalTutorial && e.exercise_video ? <TutorialPlayer uri={e.exercise_video} /> : null}
              </View>
            </View>
            <View className='pb-6'>
              <TouchableOpacity
                style={{ paddingVertical: 16, borderRadius: 100, width: "100%" }}
                className='bg-blue-500 flex-row justify-center items-center'
                onPress={() => setModalTutorial(!modalTutorial)}
              >
                <Text className='text-white text-center' style={{ fontFamily: "Jost-Medium", fontSize: 18 }}>
                  {t("start_training.continue_exercise")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </FadeOverlay>

        {timer || modal || modalTutorial || showProofStep ? null : (
          <>
            <View className='absolute z-30 left-5 flex-row justify-start top-10'>
              <TouchableOpacity onPress={() => setModal(true)} className='rounded-full bg-blue-500 dark:bg-white p-1'>
                <Ionicons name='arrow-back' size={24} color={isDark ? "black" : "white"} />
              </TouchableOpacity>
            </View>
            {e.exercise_video ? (
              <View className='absolute z-30 right-5 flex-row justify-end top-10'>
                <TouchableOpacity onPress={() => setModalTutorial(true)} className='rounded-full bg-blue-500 dark:bg-white p-1'>
                  <Ionicons name='videocam-sharp' size={24} color={isDark ? "black" : "white"} />
                </TouchableOpacity>
              </View>
            ) : null}
          </>
        )}

        {timer ? (
          currentExerciseIndex === 0 && status === "start" ? (
            <View className='flex-1 w-full h-full items-center absolute z-20 bg-white dark:bg-black'>
              <ExerciseImage uri={e.exercise_image} name={e.exercise_name} className='w-full h-[60%]' />
              <View className='w-full h-[40%] flex-col items-center justify-between pb-16 pt-12'>
                <View className='flex-col gap-y-3'>
                  <Text className='text-blue-500 dark:text-white text-center' style={{ fontFamily: "Jost-Bold", fontSize: 34, textTransform: "uppercase" }}>
                    {t("start_training.ready_to_go")}
                  </Text>
                  <Text className='text-black dark:text-white text-center' style={{ fontFamily: "Jost-Bold", fontSize: 24, textTransform: "uppercase" }}>
                    {e.exercise_name}
                  </Text>
                </View>
                <View className='flex-row justify-end items-center w-full'>
                  <View className='flex-row justify-between items-center w-[63%]'>
                    <CountdownCircleTimer
                      isPlaying
                      duration={30}
                      strokeWidth={8}
                      size={110}
                      colors={isDark ? ["#ffffff", '#ef4444', '#ef4444', '#ef4444'] : ["#000000", '#ef4444', '#ef4444', '#ef4444']}
                      colorsTime={[10, 5, 2, 0]}
                      onComplete={() => finishBreak()}
                    >
                      {({ remainingTime }) => <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Extrabold", fontSize: 50 }}>{remainingTime}</Text>}
                    </CountdownCircleTimer>
                    <TouchableOpacity onPress={() => finishBreak()}>
                      <Ionicons name='chevron-forward' size={34} color={isDark ? "white" : "black"} />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>
          ) : (
            <View className='flex-1 w-full h-full justify-end items-center absolute z-20 bg-blue-500 dark:bg-black'>
              <ExerciseImage uri={e.exercise_image} name={e.exercise_name} className='w-full h-[60%]' />
              <View className='w-full h-1/2 flex-col justify-between p-5'>
                <View className='flex-col w-full gap-y-1.5'>
                  <Text className='text-white text-start' style={{ fontFamily: "Jost-Bold", fontSize: 14, textTransform: "uppercase" }}>
                    {t("start_training.next_progress", { current: currentExerciseIndex + 1, total: exercise.length })}
                  </Text>
                  <View className='flex-row justify-between items-center w-full'>
                    <Text className='text-white' style={{ fontFamily: "Jost-Bold", fontSize: 14, textTransform: "uppercase" }}>{e.exercise_name}</Text>
                    <Text className='text-white' style={{ fontFamily: "Jost-Bold", fontSize: 14 }}>
                      {e.repetition !== null ? `x${e.repetition}` : e.countdown_seconds !== null ? convertToCountdown(e.countdown_seconds) : e.distance !== null ? `${e.distance} m` : null}
                    </Text>
                  </View>
                </View>
                <View className='flex-col justify-center gap-y-1.5 items-center w-full'>
                  <Text className='text-white' style={{ fontFamily: "Jost-Bold", fontSize: 28, textTransform: "uppercase" }}>
                    {t("start_training.rest")}
                  </Text>
                  <CountdownCircleTimer
                    key={`rest-${currentExerciseIndex}-${timerKey}`}
                    isPlaying
                    duration={timelapses[currentExerciseIndex] ?? 30}
                    onUpdate={(remainingTime) => { restRemaining.current = remainingTime }}
                    strokeWidth={0}
                    size={150}
                    colors={["#ef4444", '#ef4444', '#ef4444', '#ef4444']}
                    colorsTime={[7, 5, 2, 0]}
                    onComplete={() => finishBreak()}
                  >
                    {({ remainingTime }) => <Text className='text-white' style={{ fontFamily: "Jost-Extrabold", fontSize: 30 }}>{convertToCountdown(remainingTime)}</Text>}
                  </CountdownCircleTimer>
                </View>
                <View className='flex-col gap-y-3 items-center w-full'>
                  <TouchableOpacity
                    className='bg-blue-400 dark:bg-transparent dark:border dark:border-white max-w-xs w-full py-4 rounded-full'
                    onPress={() => {
                      const remaining = Math.ceil(restRemaining.current ?? timelapses[currentExerciseIndex] ?? 30)
                      const next = remaining + 20
                      const updated = [...timelapses]
                      updated[currentExerciseIndex] = next
                      setTimelapses(updated)
                      restRemaining.current = next
                      setTimerKey((prev) => prev + 1)
                    }}
                  >
                    <Text className='text-white uppercase text-center text-lg'>+20</Text>
                  </TouchableOpacity>
                  <TouchableOpacity className='bg-white max-w-xs w-full py-4 rounded-full' onPress={() => finishBreak()}>
                    <Text className='text-blue-500 dark:text-black uppercase text-center text-lg'>{t("start_training.skip")}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )
        ) : null}

        <View className='flex-col justify-start items-center h-[50%] w-full'>
          <TrainingNavigator exercise={exercise} currentIndex={currentExerciseIndex} />
          <View className='flex-col w-full h-full items-center justify-between pb-[115px] pt-20 px-14'>
            <Text className='text-black dark:text-white text-center' style={{ fontFamily: "Jost-Bold", fontSize: 20, textTransform: "uppercase" }}>
              {e.exercise_name}
            </Text>
            {e.repetition != null ? (
              <Text className='text-black dark:text-white text-center' style={{ fontFamily: "Jost-Extrabold", fontSize: 40 }}>{`x${e.repetition}`}</Text>
            ) : e.distance != null ? (
              <Text className='text-black dark:text-white text-center' style={{ fontFamily: "Jost-Extrabold", fontSize: 40 }}>{`${e.distance} m`}</Text>
            ) : (
              <CountdownCircleTimer
                key={`exercise-${currentExerciseIndex}-${restartCount}`}
                isPlaying={!timer && !modal && !modalTutorial && !showProofStep && !paused}
                duration={e.countdown_seconds ?? 30}
                strokeWidth={0}
                size={200}
                colors={["#ef4444", '#ef4444', '#ef4444', '#ef4444']}
                colorsTime={[7, 5, 2, 0]}
                onComplete={() => { handleFinishExercise() }}
              >
                {({ remainingTime }) => <Text className='text-black dark:text-white' style={{ fontFamily: "Jost-Extrabold", fontSize: 50 }}>{convertToCountdown(remainingTime)}</Text>}
              </CountdownCircleTimer>
            )}

            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, width: "100%" }}>
              <TouchableOpacity
                accessibilityLabel="Gerakan sebelumnya"
                disabled={isFirst}
                onPress={handlePrevious}
                style={{ width: 56, height: 52, borderRadius: 100, backgroundColor: sideButtonBg, alignItems: "center", justifyContent: "center", opacity: isFirst ? 0.35 : 1 }}
              >
                <Ionicons name='play-skip-back' size={22} color={sideIconColor} />
              </TouchableOpacity>

              {isDuration ? (
                <TouchableOpacity
                  accessibilityLabel={paused ? "Lanjut" : "Jeda"}
                  onPress={() => setPaused((prev) => !prev)}
                  style={{ flex: 1, height: 52, borderRadius: 100, backgroundColor: mainButtonBg, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name={paused ? 'play' : 'pause'} size={28} color={mainIconColor} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  accessibilityLabel={t("start_training.done")}
                  onPress={() => { handleFinishExercise() }}
                  style={{ flex: 1, height: 52, borderRadius: 100, backgroundColor: mainButtonBg, alignItems: "center", justifyContent: "center" }}
                >
                  <Ionicons name='checkmark' size={30} color={mainIconColor} />
                </TouchableOpacity>
              )}

              <TouchableOpacity
                accessibilityLabel="Gerakan berikutnya"
                onPress={() => { handleFinishExercise() }}
                style={{ width: 56, height: 52, borderRadius: 100, backgroundColor: sideButtonBg, alignItems: "center", justifyContent: "center" }}
              >
                <Ionicons name='play-skip-forward' size={22} color={sideIconColor} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </>
    )
  }

  const current = exercise[currentExerciseIndex]

  return (
    <View className='flex-1 bg-white h-full w-full dark:bg-black'>
      {current ? (
        <View style={{ height: "50%", width }}>
          <ExerciseImage uri={current.exercise_image} name={current.exercise_name} className='w-full h-full' />
        </View>
      ) : null}
      {renderExerciseInfo()}
    </View>
  )
}

export default StartTraining
