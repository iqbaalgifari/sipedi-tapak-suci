import CarouselMarquee from '@/components/ui/welcome/CarouselMarquee';
import React, { useEffect, useState } from 'react';
import * as SecureStore from "expo-secure-store"
import { StackActions, useNavigation } from '@react-navigation/native';
import { View } from 'react-native';

export default function WelcomeScreen(): JSX.Element {

  const navigation = useNavigation();
  const [ isCheckingToken, setIsCheckingToken ] = useState(true); // 🧠 state to control render

  useEffect(() => {
    const checkToken = async () => {
      const token = await SecureStore.getItem("token");
      if (token) {
        navigation.dispatch(StackActions.replace("tapaksuci"));
      } else {
        setIsCheckingToken(false); // ✅ allow screen to render if no token
      }
    };

    checkToken();
  }, []);

  return (
    <>
      {isCheckingToken ? null : (
        <View className='flex-1 w-full h-full'>
          <CarouselMarquee/>
        </View>
      )}
    </>
  );
}