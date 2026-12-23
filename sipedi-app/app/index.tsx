import { StackActions, useNavigation } from "@react-navigation/native";
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Dimensions,
  FlatList,
  Image,
  TouchableOpacity,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import { useTranslation } from "react-i18next";
import { useDispatch } from "react-redux";
import { setIsFirstLaunch } from "@/context/features/authSlice";

const { width, height } = Dimensions.get("window");

const Slide = ({ item }: { item: any }) => {
  const { t } = useTranslation();
  return (
    <View className="items-center" style={{ width: width, height: "75%" }}>
      <Image
        source={item.image}
        style={{ height: "100%", width: width, resizeMode: "contain" }}
      />
      <View style={{ maxWidth: "90%" }}>
        <Text
          className="text-black uppercase text-center dark:text-white"
          style={{ fontFamily: "Jost-Bold", fontSize: 24 }}
        >
          {item.title}
        </Text>
        <Text
          className="text-black dark:text-white text-center text-[16px]"
          style={{ fontFamily: "Jost", marginTop: 8 }}
        >
          {item.subtitle}
        </Text>
      </View>
    </View>
  );
};

const OnboardingScreen = () => {
  const navigation = useNavigation();
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const ref = useRef<FlatList<any>>(null);
  const { t } = useTranslation();
  const dispatch = useDispatch()

  const firstTimeLaunch = () => {
    dispatch(setIsFirstLaunch())
    navigation.dispatch(StackActions.replace("welcome"));
  };

  const slides = [
    {
      id: "1",
      image: require("../assets/images/boxing-onboard.png"),
      title: t("onboarding.choose_your_martial_art"),
      subtitle: t(
        "onboarding.we_provide_various_kinds_of_martial_arts_training_here_in_strikely_you_can_choose_martial_arts_training_from_boxing_muay_thai_taekwondo_kick_boxing_and_mma",
      ),
    },
    {
      id: "2",
      image: require("../assets/images/workout-onboard.png"),
      title: t("onboarding.no_equipment_training"),
      subtitle: t(
        "onboarding.we_provide_martial_arts_training_with_no_equipment_so_you_can_train_at_home_but_you_have_to_do_the_roadwork_training_running_on_the_street_to_increase_your_stamina_and_of_course_it_s_safe_and_exciting",
      ),
    },
    {
      id: "3",
      image: require("../assets/images/start-now.png"),
      title: t("onboarding.start_now"),
      subtitle: t("onboarding.start_now_description"),
    },
  ];

  const Footer = () => {
    return (
      <View className="justify-between p-5" style={{ height: height * 0.25 }}>
        <View className="flex-row justify-center gap-x-2 mt-5">
          {slides.map((_, index) => (
            <View
              key={index}
              className={`h-[3px] rounded-sm ${currentSlideIndex === index ? "w-6 bg-blue-500 dark:bg-white" : "w-2.5 bg-gray-400 dark:bg-slate-400"}`}
            />
          ))}
        </View>
        <View className="mb-5">
          {currentSlideIndex === slides.length - 1 ? (
            <View className="flex-row">
              <TouchableOpacity
                onPress={firstTimeLaunch}
                className="bg-blue-500 flex-1 justify-center items-center dark:bg-white rounded-md p-4"
              >
                <Text
                  className="uppercase text-white dark:text-black"
                  style={{ fontFamily: "Jost-Bold" }}
                >
                  {t("onboarding.get_started")}
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View className="flex-row gap-x-4 items-center">
              <TouchableOpacity
                onPress={skipSlide}
                className="border border-black flex-1 justify-center items-center dark:border-white rounded-md p-4"
              >
                <Text
                  className="uppercase text-center text-black dark:text-white"
                  style={{ fontFamily: "Jost-Bold" }}
                >
                  {t("onboarding.skip")}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={goNextSlide}
                className="bg-blue-500 flex-1 justify-center items-center dark:bg-white rounded-md p-4"
              >
                <Text
                  className="uppercase text-center text-white dark:text-black"
                  style={{ fontFamily: "Jost-Bold" }}
                >
                  {t("onboarding.next")}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  const updateCurrentSlideIndex = (e: any) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const currentIndex = Math.round(offsetX / width);
    setCurrentSlideIndex(currentIndex);
  };

  const goNextSlide = () => {
    const nextSlideIndex = currentSlideIndex + 1;
    if (nextSlideIndex != slides.length) {
      const offset = nextSlideIndex * width;
      ref?.current?.scrollToOffset({ offset });
      setCurrentSlideIndex(nextSlideIndex);
    }
  };

  const skipSlide = () => {
    const lastSlideIndex = slides.length - 1;
    const offset = lastSlideIndex * width;
    ref?.current?.scrollToOffset({ offset });
    setCurrentSlideIndex(lastSlideIndex);
  };

  return (
    <>
      <View className="flex-1 bg-white dark:bg-black">
        <FlatList
          ref={ref}
          onMomentumScrollEnd={updateCurrentSlideIndex}
          pagingEnabled
          data={slides}
          contentContainerStyle={{ height: height * 0.75 }}
          horizontal
          showsHorizontalScrollIndicator={false}
          renderItem={({ item }) => <Slide item={item} />}
        />
        <Footer />
      </View>
    </>
  );
};

export default OnboardingScreen;
