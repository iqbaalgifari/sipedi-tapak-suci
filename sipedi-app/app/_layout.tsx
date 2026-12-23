import { DarkTheme, DefaultTheme, ThemeProvider, NavigationContainer } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useState } from 'react';
import 'react-native-reanimated';
import '@/api/setupApi';
import { useColorScheme } from '@/hooks/useColorScheme';
import Rootstack from '@/components/navigation/Rootstack';
import {PaperProvider} from "react-native-paper"
import Toast from "react-native-toast-message"
import "../global.css"
import '@/i18n';
import { Provider } from 'react-redux';
import { persistor, store } from '@/context/store';
import { PersistGate } from 'redux-persist/integration/react';
import { ActivityIndicator, View } from 'react-native';
import 'react-native-reanimated'
import 'react-native-gesture-handler'
import AnimatedSplashScreen from '@/components/AnimatedSplashScreeen';
import OfflineOverlay from '@/components/ui/utils/OfflineOverlay';
import UpdatePrompt from '@/components/UpdatePrompt';

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 0, fade: false });

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [lottieFinished, setLottieFinished] = useState(false);
  const [splashGone, setSplashGone] = useState(false);
  
  const [loaded] = useFonts({
    Jost: require('../assets/fonts/Jost-Regular.ttf'),
    "Jost-Medium": require("../assets/fonts/Jost-Medium.ttf"),
    "Jost-Semibold": require("../assets/fonts/Jost-SemiBold.ttf"),
    "Jost-Bold": require("../assets/fonts/Jost-Bold.ttf"),
    "Jost-Extrabold": require("../assets/fonts/Jost-ExtraBold.ttf"),
    "Jost-Black": require("../assets/fonts/Jost-Black.ttf")
  });

  const showApp = loaded && lottieFinished;

  return (
    <>
      <View style={{flex: 1, backgroundColor: '#000000' }}>
        {showApp && (
          <Provider store={store}>
            <PersistGate loading={<ActivityIndicator />} persistor={persistor}>
              <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
                <PaperProvider>
                  <Rootstack />
                </PaperProvider>
              </ThemeProvider>
              {/* Di atas Rootstack, di bawah Toast: muncul saat tidak ada internet */}
              <OfflineOverlay />
              <UpdatePrompt />
              <Toast />
            </PersistGate>
          </Provider>
        )}

      {!splashGone && (
        <AnimatedSplashScreen
          ready={loaded}
          exit={lottieFinished}
          onLottieFinish={() => setLottieFinished(true)}
          onExited={() => setSplashGone(true)}
        />
      )}
    </View>
    </>
  );
}