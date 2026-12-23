import React, { useEffect } from 'react';
import { useColorScheme } from '@/hooks/useColorScheme';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeScreen from '.';
import TabBar from '@/components/TabBar';
import ProgramListScreen from './ProgramListScreen';
import ReportScreen from './report';
import SettingsScreen from './settings';
import { useTranslation } from 'react-i18next';
import { useNavigation } from '@react-navigation/native';
import { useAppSelector } from '@/hooks/useAppDispatch';
import { usePushNotifications } from "@/hooks/usePushNotification";

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const Tab = createBottomTabNavigator();
  const { t } = useTranslation();
  const { isLoggedIn } = useAppSelector((state) => state.auth);

  const navigation = useNavigation();
  usePushNotifications();

  useEffect(() => {
    if (isLoggedIn === false) {
      navigation.reset({ index: 0, routes: [{ name: "welcome" as never }] });
    }
  }, [isLoggedIn]);

  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tab.Screen
        name='index'
        options={{
          title: t("tapaksuci.training"),
          headerShown: false,
        }}
        component={HomeScreen}
      />
      <Tab.Screen
        name='programs'
        options={{
          title: t("tapaksuci.program"),
          headerTitle: t("program.title"),
          headerTitleStyle: { fontFamily: "Jost-Bold", textTransform: "uppercase", width: "100%" },
          headerStyle: { shadowColor: "transparent", backgroundColor: colorScheme === "dark" ? "black" : "white" },
          headerShown: true,
        }}
        component={ProgramListScreen}
      />
      <Tab.Screen
        name='report'
        options={{
          title: t("tapaksuci.report"),
          headerTitle: t("tapaksuci.report"),
          headerTitleStyle: { fontFamily: "Jost-Bold", textTransform: "uppercase", width: "100%" },
          headerStyle: { shadowColor: "transparent", backgroundColor: colorScheme === "dark" ? "black" : "white" },
          headerShown: true,
        }}
        component={ReportScreen}
      />
      <Tab.Screen
        name='settings'
        options={{
          title: t("tapaksuci.settings"),
          headerTitle: t("tapaksuci.settings"),
          headerTitleStyle: { fontFamily: "Jost-Bold", textTransform: "uppercase", width: "100%" },
          headerStyle: { shadowColor: "transparent", backgroundColor: colorScheme === "dark" ? "black" : "white" },
          headerShown: true,
        }}
        component={SettingsScreen}
      />
    </Tab.Navigator>
  );
}
