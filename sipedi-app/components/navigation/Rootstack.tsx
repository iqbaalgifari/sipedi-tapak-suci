import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import TabLayout from "@/app/tapaksuci/_layout";
import WelcomeScreen from "@/app/WelcomeScreen";
import OnboardingScreen from "@/app/index";
import StartTraining from "@/app/tapaksuci/StartTrainingScreen";
import FinishedExercise from "@/app/tapaksuci/FinishedTrainingScreen";
import { useColorScheme } from "react-native";
import AboutDevelopers from "@/app/tapaksuci/settings/AboutDeveloperScreen";
import ExerciseList from "@/app/tapaksuci/ExerciseListScreen";
import EditProfileScreen from "@/app/tapaksuci/settings/EditProfileScreen";
import { useTranslation } from "react-i18next";
import MartialArtSearchScreen from "@/app/tapaksuci/MartialArtSearchScreen";
import MartialArtListScreen from "@/app/tapaksuci/MartialArtListScreen";
import UnfinishedTrainingScreen from "@/app/tapaksuci/UnfinishedTrainingScreen";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { useAppDeepLinks } from "@/hooks/useResetPasswordDeeplink";
import NotificationsScreen from "@/app/tapaksuci/NotificationScreen";
import ProgramListScreen from "@/app/tapaksuci/ProgramListScreen";
import ProgramDetailScreen from "@/app/tapaksuci/ProgramDetailScreen";

export default function Rootstack() {
  const Stack = createNativeStackNavigator();
  const colorScheme = useColorScheme();
  const { t } = useTranslation();
  const { isLoggedIn, isFirstLaunch } = useAppSelector((state) => state.auth);

  useAppDeepLinks();

  return (
    <Stack.Navigator screenOptions={{ animation: "fade_from_bottom" }}>
      {isFirstLaunch === true ? null : (
        <Stack.Screen name="onboard" component={OnboardingScreen} options={{ headerShown: false }} />
      )}

      {isLoggedIn === false && (
        <Stack.Screen name="welcome" component={WelcomeScreen} options={{ headerShown: false }} />
      )}

      <Stack.Screen name="tapaksuci" component={TabLayout} options={{ headerShown: false }} />
      <Stack.Screen
        name="notifications"
        component={NotificationsScreen}
        options={{
          headerShown: true,
          headerTitle: t("rootstack.notifications"),
          headerTitleStyle: { fontFamily: "Jost-Bold", fontSize: 16 },
          contentStyle: { shadowColor: "transparent" },
          headerStyle: { backgroundColor: colorScheme === "dark" ? "black" : "white" },
        }}
      />
      <Stack.Screen
        name="program-list"
        component={ProgramListScreen}
        options={{
          headerShown: true,
          headerTitle: t("rootstack.program_list"),
          headerTitleStyle: { fontFamily: "Jost-Bold", fontSize: 16 },
          contentStyle: { shadowColor: "transparent" },
          headerStyle: { backgroundColor: colorScheme === "dark" ? "black" : "white" },
        }}
      />
      <Stack.Screen
        name="program-detail"
        component={ProgramDetailScreen}
        getId={({ params }) => (params as { programId?: string } | undefined)?.programId}
        options={{
          headerShown: true,
          headerTitle: t("rootstack.program_detail"),
          headerTitleStyle: { fontFamily: "Jost-Bold", fontSize: 16 },
          contentStyle: { shadowColor: "transparent" },
          headerStyle: { backgroundColor: colorScheme === "dark" ? "black" : "white" },
        }}
      />
      <Stack.Screen name="search-training" component={MartialArtSearchScreen} options={{ headerShown: false }} />
      <Stack.Screen name="training-catalog" component={MartialArtListScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="exercise-list"
        component={ExerciseList}
        getId={({ params }) => (params as { trainingId?: string } | undefined)?.trainingId}
        options={{ headerShown: false }}
      />
      <Stack.Screen name="start-training" component={StartTraining} options={{ headerShown: false }} />
      <Stack.Screen name="finished-training" component={FinishedExercise} options={{ headerShown: false }} />
      <Stack.Screen
        name="unfinished-training"
        component={UnfinishedTrainingScreen}
        options={{
          headerShown: true,
          headerTitle: t("rootstack.unfinished_training"),
          headerTitleStyle: { fontFamily: "Jost-Bold", fontSize: 16 },
          contentStyle: { shadowColor: "transparent" },
          headerStyle: { backgroundColor: colorScheme === "dark" ? "black" : "white" },
        }}
      />
      <Stack.Screen
        name="settings/edit-profile"
        component={EditProfileScreen}
        options={{
          headerShown: true,
          headerTitle: t("rootstack.edit_profile"),
          headerTitleStyle: { fontFamily: "Jost-Bold", fontSize: 16 },
          contentStyle: { shadowColor: "transparent" },
          headerStyle: { backgroundColor: colorScheme === "dark" ? "black" : "white" },
        }}
      />
      <Stack.Screen
        name="settings/about-developer"
        component={AboutDevelopers}
        options={{
          headerShown: true,
          headerTitle: t("rootstack.about_developer"),
          headerTitleStyle: { fontFamily: "Jost-Bold", fontSize: 16 },
          contentStyle: { shadowColor: "transparent" },
          headerStyle: { backgroundColor: colorScheme === "dark" ? "black" : "white" },
        }}
      />
    </Stack.Navigator>
  );
}
