import React, { useEffect, useRef, useState } from "react";
import { StatusBar, StyleSheet } from "react-native";
import LottieView from "lottie-react-native";
import * as SplashScreen from "expo-splash-screen";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

const LOGO_EXIT_MS = 350;
const BG_DELAY_MS = 300;
const BG_FADE_MS = 400;

type Props = {
  ready: boolean;            // font sudah dimuat -> native splash boleh dilepas
  exit: boolean;             // true setelah Lottie selesai
  onLottieFinish: () => void;
  onExited: () => void;      // overlay selesai, boleh di-unmount
};

export default function AnimatedSplashScreen({ ready, exit, onLottieFinish, onExited }: Props) {
  const lottieRef = useRef<LottieView>(null);
  // const [statusBarHidden, setStatusBarHidden] = useState(true);
  const logoOpacity = useSharedValue(1);
  const logoScale = useSharedValue(1);
  const bgOpacity = useSharedValue(1);

  // Lepas native splash dulu, baru mulai Lottie (tidak main di bawah native splash)
  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync().then(() => lottieRef.current?.play());
  }, [ready]);

  // Exit: logo saja dulu, lalu container
  useEffect(() => {
    if (!exit) return;
    const ease = Easing.in(Easing.cubic);
    logoOpacity.value = withTiming(0, { duration: LOGO_EXIT_MS, easing: ease });
    logoScale.value = withTiming(1.15, { duration: LOGO_EXIT_MS, easing: ease });
    bgOpacity.value = withDelay(BG_DELAY_MS, withTiming(0, { duration: BG_FADE_MS }));

    // Munculkan status bar lagi setelah logo hilang (latar masih hampir hitam)
    const done = setTimeout(onExited, BG_DELAY_MS + BG_FADE_MS + 50);
    return () => {
      clearTimeout(done);
    };
  }, [exit]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));
  const bgStyle = useAnimatedStyle(() => ({ opacity: bgOpacity.value }));

  return (
    <Animated.View
      pointerEvents={exit ? "none" : "auto"}
      style={[StyleSheet.absoluteFill, styles.container, bgStyle]}
    >
      <StatusBar hidden={true} animated={false} />

      <Animated.View style={logoStyle}>
        <LottieView
          ref={lottieRef}
          autoPlay={false}
          loop={false}
          source={require("@/assets/images/sipedi-tapak-suci-logo.json")}
          style={{ width: 360, aspectRatio: 1 }}
          onAnimationFinish={(isCancelled) => {
            if (!isCancelled) onLottieFinish();
          }}
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#C62F2A",
  },
});