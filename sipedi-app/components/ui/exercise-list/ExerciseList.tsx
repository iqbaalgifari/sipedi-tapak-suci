import { View, Text, useColorScheme, TouchableOpacity, ActivityIndicator, ScrollView, Image, Dimensions } from 'react-native'
import React, { useEffect, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { PublicRepository } from '@/repository/public/PublicRepository'
import { convertToCountdown } from '@/utils/TimeConverter'
import { Ionicons } from '@expo/vector-icons'
import { MartialArtRepository } from '@/repository/user/MartialArtRepository'
import { useTranslation } from 'react-i18next'
import { useAppSelector } from '@/hooks/useAppDispatch'
import { ShowToast } from '../utils/ShowToast'
import ScreenLoader from '../utils/ScreenLoader'

const publicRepository = new PublicRepository();
const martialArtRepository = new MartialArtRepository();
const { width } = Dimensions.get("screen");

export default function ExerciseListComponent({
  trainingId,
  programId,
  programScheduleId,
  trainingImage,
  trainingName,
  estimatedMinutes,
}: {
  trainingId: string
  programId?: string
  programScheduleId?: string
  trainingImage?: string | null
  trainingName?: string
  estimatedMinutes?: number | null
}) {
  const [exercise, setExercise] = useState<any[]>([]);
  const [resolvedImage, setResolvedImage] = useState<string | null>(trainingImage ?? null);
  const [resolvedName, setResolvedName] = useState<string>(trainingName ?? "");
  const [mins, setMins] = useState<number | null>(estimatedMinutes ?? null);
  const [notFound, setNotFound] = useState(false);
  const [isScrolled, setScrolled] = useState(false);
  const [screenLoading, setScreenLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const colorScheme = useColorScheme();
  const navigation = useNavigation<any>();
  const { isLoggedIn } = useAppSelector((state) => state.auth);
  const { t } = useTranslation();

  useEffect(() => {
    let active = true;
    setScreenLoading(true);
    setNotFound(false);
    setResolvedImage(trainingImage ?? null);
    setResolvedName(trainingName ?? "");
    setMins(estimatedMinutes ?? null);

    const load = async () => {
      if (!trainingId) {
        if (active) {
          setNotFound(true);
          setScreenLoading(false);
        }
        return;
      }

      try {
        if (!trainingImage || !trainingName || estimatedMinutes == null) {
          const detailRes = await publicRepository.GetTrainingDetailByTrainingId(trainingId);
          if (!active) return;

          if (detailRes?.status === 200 && detailRes.data) {
            const detail = detailRes.data;
            setResolvedImage((prev) => prev || detail.training_image || null);
            setResolvedName((prev) => prev || detail.training_name || "");
            setMins((prev) => prev ?? detail.estimated_minutes ?? null);
          }
        }

        const response = await publicRepository.GetExercisesByTraining(trainingId);
        if (!active) return;

        const sortedExercise = [...(response.data ?? [])].sort((a: any, b: any) =>
          a.exercise_name.localeCompare(b.exercise_name)
        );
        setExercise(sortedExercise);
      } catch (error: any) {
        console.error("Error", error);
        if (active) setNotFound(true);
      } finally {
        if (active) setScreenLoading(false);
      }
    };

    load();
    return () => {
      active = false;
    };
  }, [trainingId, trainingImage, trainingName, estimatedMinutes]);

  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate(isLoggedIn ? "tapaksuci" : "welcome");
    }
  };

  const handleScroll = (e: any) => {
    setScrolled(e.nativeEvent.contentOffset.y > 135);
  };

  const handleStartTraining = async () => {
    if (!isLoggedIn) {
      ShowToast("info", t("toast.information"), t("deeplink.login_to_start"));
      navigation.navigate("welcome");
      return;
    }

    setLoading(true);
    try {
      const response = await martialArtRepository.StartTraining(trainingId, {
        program_id: programId ?? null,
        program_schedule_id: programScheduleId ?? null,
      });
      if (response.status === 201) {
        navigation.reset({
          index: 0,
          routes: [
            { name: "start-training" as never, params: { trainingId, status: "start" } },
          ],
        });
      }
    } catch (error: any) {
      console.error("Error while starting training :", error);
      ShowToast("error", t("toast.error"), typeof error === "string" ? error : "Gagal memulai latihan.");
    } finally {
      setLoading(false);
    }
  };

  if (screenLoading) {
    return <ScreenLoader screenLoading={screenLoading} />;
  }

  if (notFound) {
    return (
      <View className="flex-1 bg-white dark:bg-black items-center justify-center px-6" style={{ gap: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: "#fee2e2", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="alert-circle-outline" size={30} color="#dc2626" />
        </View>
        <Text className="text-black dark:text-white text-center" style={{ fontFamily: "Jost-Bold", fontSize: 20 }}>
          {t("deeplink.not_found_title")}
        </Text>
        <Text className="text-gray-500 dark:text-gray-400 text-center" style={{ fontFamily: "Jost", fontSize: 14 }}>
          {t("deeplink.not_found_message")}
        </Text>
        <TouchableOpacity onPress={handleBack} className="bg-blue-500 dark:bg-white px-6 py-3 rounded-full mt-2">
          <Text className="text-white dark:text-black" style={{ fontFamily: "Jost-Bold", fontSize: 14 }}>
            {t("deeplink.back_home")}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const displayedMinutes = estimatedMinutes ?? mins;

  return (
    <>
      <View
        className={`absolute w-full top-0 z-10 justify-start gap-x-6 flex-row items-center p-5 ${
          isScrolled ? "bg-white dark:bg-black" : "bg-transparent dark:bg-transparent"
        }`}
      >
        <TouchableOpacity onPress={handleBack}>
          <Ionicons
            name="arrow-back"
            size={24}
            color={isScrolled ? (colorScheme === "dark" ? "white" : "black") : "white"}
          />
        </TouchableOpacity>
        {isScrolled ? (
          <Text numberOfLines={1} className="text-black dark:text-white flex-1" style={{ fontFamily: "Jost-Extrabold", fontSize: 22 }}>
            {resolvedName}
          </Text>
        ) : null}
      </View>

      <View className="w-full p-4 border-t-2 z-10 absolute bottom-0 border-t-gray-100 bg-white dark:bg-black dark:border-t-neutral-900">
        <TouchableOpacity
          onPress={handleStartTraining}
          disabled={loading}
          className="w-full bg-blue-500 dark:bg-white py-4 rounded-full"
        >
          {loading ? (
            <ActivityIndicator size="small" color={colorScheme === "dark" ? "black" : "white"} />
          ) : (
            <Text className="text-white dark:text-black text-center" style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
              {t("exercise_list.start")}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        onScroll={handleScroll}
        showsVerticalScrollIndicator={false}
        style={{ backgroundColor: colorScheme === "dark" ? "black" : "white" }}
        contentContainerStyle={{ gap: 12, paddingBottom: 85 }}
      >
        <View className="relative w-full h-[220px] bg-neutral-900">
          {resolvedImage ? (
            <Image source={{ uri: resolvedImage }} resizeMode="cover" className="w-full h-full" />
          ) : null}
          <View className="w-full h-full absolute top-0 bg-black opacity-30" />
        </View>

        <View className="dark:bg-black bg-white -mt-10 h-full px-5 pt-6 gap-y-6" style={{ width, borderRadius: 25 }}>
          <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Extrabold", fontSize: 20 }}>
            {resolvedName}
          </Text>

          <View className="flex-row justify-center gap-x-3 items-center w-full">
            <View className="bg-gray-100 w-1/2 dark:bg-neutral-950 rounded-2xl p-5 flex-col justify-center items-center">
              <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Extrabold" }}>
                {displayedMinutes != null ? `${displayedMinutes} ${t("exercise_list.mins")}` : "—"}
              </Text>
              <Text className="text-gray-600 dark:text-neutral-300" style={{ fontFamily: "Jost" }}>
                {t("exercise_list.duration")}
              </Text>
            </View>
            <View className="bg-gray-100 w-1/2 dark:bg-neutral-950 rounded-2xl p-5 flex-col justify-center items-center">
              <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Extrabold" }}>
                {exercise.length}
              </Text>
              <Text className="text-gray-600 dark:text-neutral-300" style={{ fontFamily: "Jost" }}>
                {t("exercise_list.exercises")}
              </Text>
            </View>
          </View>

          <Text className="text-black dark:text-white text-lg" style={{ fontFamily: "Jost-Bold" }}>
            {t("exercises")}
          </Text>

          <View className="flex-col justify-start gap-y-5">
            {exercise.map((e, index) => {
              const isLast = index === exercise.length - 1;
              return (
                <View
                  key={e.id ?? index}
                  className={`flex-row gap-x-3 justify-start items-center pb-4 border-b-gray-100 dark:border-b-neutral-900 ${
                    isLast ? "border-b-0" : "border-b-2"
                  }`}
                >
                  {e.exercise_image ? (
                    <Image resizeMode="cover" source={{ uri: e.exercise_image }} className="w-[82px] h-[82px] rounded-xl" />
                  ) : null}
                  <View className="flex-col flex-1 justify-start gap-y-1 items-start">
                    <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 15 }}>
                      {e.exercise_name}
                    </Text>
                    <Text className="text-gray-600 dark:text-gray-300" style={{ fontFamily: "Jost" }}>
                      {e.repetition !== null
                        ? `x${e.repetition}`
                        : e.countdown_seconds !== null
                        ? convertToCountdown(e.countdown_seconds)
                        : e.distance !== null
                        ? `${e.distance} m`
                        : null}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </>
  );
}
