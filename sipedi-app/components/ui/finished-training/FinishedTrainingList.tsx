import { View, Text, ScrollView, TouchableOpacity, useColorScheme, Image } from "react-native";
import React, { useEffect, useState } from "react";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { PublicRepository } from "@/repository/public/PublicRepository";
import { useTranslation } from "react-i18next";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import ScreenLoader from "../utils/ScreenLoader";

type RootStackParamList = {
  "tapaksuci": undefined;
  "exercise-list": {
    trainingId: string;
    trainingImage?: string | null;
    trainingName: string;
    estimatedMinutes?: number | null;
  };
};

const publicRepository = new PublicRepository();

export default function FinishedTrainingList({ trainingId }: { trainingId: string }) {
  const colorScheme = useColorScheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [current, setCurrent] = useState<any>(null);
  const [screenLoading, setScreenLoading] = useState(true);
  const { t } = useTranslation();
  const [otherTrainings, setOtherTrainings] = useState<any[]>([]);

  useEffect(() => {
    getTrainings();
  }, []);

  const getTrainings = async () => {
    try {
      const [detailRes, listRes] = await Promise.allSettled([
        publicRepository.GetTrainingDetailByTrainingId(trainingId),
        publicRepository.GetAllTrainings(1, 8),
      ]);

      if (detailRes.status === "fulfilled" && detailRes.value?.status === 200) {
        setCurrent(detailRes.value.data);
      }
      if (listRes.status === "fulfilled" && listRes.value?.status === 200) {
        const all: any[] = listRes.value.data ?? [];
        setOtherTrainings(all.filter((tr) => String(tr.id) !== String(trainingId)));
      }
    } catch (error: any) {
      console.error("Error :", error);
    } finally {
      setScreenLoading(false);
    }
  };

  if (screenLoading) {
    return <ScreenLoader screenLoading={screenLoading} />;
  }

  return (
    <>
      <View className="absolute z-30 w-full px-5 flex-row justify-between items-center top-5">
        <TouchableOpacity
          onPress={() => navigation.replace("tapaksuci")}
          className="rounded-full bg-gray-300 dark:bg-white p-1"
        >
          <Ionicons name="arrow-back" size={24} color="black" />
        </TouchableOpacity>
      </View>

      <View className="absolute w-full bottom-5 z-10 px-10">
        <TouchableOpacity
          onPress={() => navigation.replace("tapaksuci")}
          className="bg-blue-500 dark:bg-white rounded-full"
        >
          <Text className="text-white dark:text-black text-center py-4" style={{ fontFamily: "Jost-Bold", fontSize: 18 }}>
            {t("finished_training.home")}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1, width: "100%", height: "100%", backgroundColor: colorScheme === "dark" ? "black" : "white" }}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsHorizontalScrollIndicator={false}
      >
        {current && (
          <View className="relative w-full h-[300px]">
            {current.training_image ? (
              <Image
                source={{ uri: current.training_image }}
                resizeMode="cover"
                className="w-full h-full rounded-br-[100px]"
              />
            ) : null}
            <View className="w-full h-full absolute z-0 bg-black opacity-60 rounded-br-[90px]" />
            <View className="flex-col absolute justify-center w-full h-full px-5 gap-y-4 z-10 items-start">
              <Text className="text-white leading-tight" style={{ fontSize: 24, fontFamily: "Jost-Bold" }}>
                {t("finished_training.nice_youve_completed_exercise")}
              </Text>
              <Text className="text-white leading-tight" style={{ fontSize: 16, fontFamily: "Jost-Medium" }}>
                {current.training_name}
              </Text>
            </View>
          </View>
        )}

        <View className="flex-col justify-start gap-y-6 px-5 pt-4 mt-3">
          <Text className="text-black dark:text-white font-jost-bold text-2xl">
            {t("finished_training.try_another_training")}
          </Text>
          {otherTrainings.map((st, index) => {
            const isLast = index === otherTrainings.length - 1;
            const exerciseCount = st.exercises?.length ?? st.exerciseCount ?? 0;

            return (
              <TouchableOpacity
                onPress={() =>
                  navigation.navigate("exercise-list", {
                    trainingId: st.id,
                    trainingImage: st.training_image,
                    trainingName: st.training_name,
                    estimatedMinutes: st.estimated_minutes ?? null,
                  })
                }
                key={st.id ?? index}
                className={`flex-row gap-x-3 justify-start items-center pb-5 border-b-gray-100 dark:border-b-neutral-900 ${
                  isLast ? "border-b-0" : "border-b-2"
                }`}
              >
                {st.training_image ? (
                  <Image resizeMode="cover" source={{ uri: st.training_image }} className="w-[82px] h-[82px] rounded-xl" />
                ) : (
                  <View className="w-[82px] h-[82px] rounded-xl bg-blue-600" />
                )}
                <View className="flex-col flex-1 justify-start gap-y-1 items-start">
                  <Text className="text-black dark:text-white" style={{ fontFamily: "Jost-Bold", fontSize: 16 }}>
                    {st.training_name}
                  </Text>
                  <Text className="text-slate-500 dark:text-neutral-300" style={{ fontFamily: "Jost" }}>
                    {st.estimated_minutes != null ? `${st.estimated_minutes} ${t("exercise_list.mins")} • ` : ""}
                    {exerciseCount} {t("exercise_list.exercises")}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </>
  );
}
