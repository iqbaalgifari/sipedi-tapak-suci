import { useEffect } from "react";
import * as Linking from "expo-linking";
import { useNavigation } from "@react-navigation/native";

const TRAINING_LINK = /(?:^|\/)training\/([^/?#]+)/;

export type ParsedDeepLink =
  | { screen: "exercise-list"; params: { trainingId: string } };

const decodeParam = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

export const parseAppDeepLink = (url: string | null | undefined): ParsedDeepLink | null => {
  if (!url) return null;

  const trainingMatch = url.match(TRAINING_LINK);
  if (trainingMatch) {
    return { screen: "exercise-list", params: { trainingId: decodeParam(trainingMatch[1]) } };
  }

  return null;
};

let initialUrlHandled = false;

export function useAppDeepLinks() {
  const navigation = useNavigation<any>();

  useEffect(() => {
    const open = (target: ParsedDeepLink, attempt = 0) => {
      if (navigation.isReady?.() === false && attempt < 30) {
        setTimeout(() => open(target, attempt + 1), 100);
        return;
      }
      navigation.navigate(target.screen, target.params);
    };

    const handle = (url: string | null) => {
      const target = parseAppDeepLink(url);
      if (target) open(target);
    };

    Linking.getInitialURL().then((url) => {
      if (initialUrlHandled) return;
      initialUrlHandled = true;
      handle(url);
    });

    const subscription = Linking.addEventListener("url", ({ url }) => handle(url));
    return () => subscription.remove();
  }, [navigation]);
}

export const useResetPasswordDeepLink = useAppDeepLinks;
