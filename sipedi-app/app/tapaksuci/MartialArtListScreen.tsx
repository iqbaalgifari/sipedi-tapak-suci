import SearchMartialArtList from "@/components/ui/search-martial-art/SearchMartialArtList";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { useColorScheme, TouchableOpacity, Text, View } from "react-native";

type TrainingListParams = {
  search?: string;
};

type RootStackParamsList = {
  "search-training": {
    search?: string;
  };
};

export default function MartialArtListScreen() {
  const route = useRoute();
  const { search } = (route.params as TrainingListParams) || {};
  const colorScheme = useColorScheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamsList>>();
  const { t } = useTranslation();

  return (
    <>
      <View className="flex-row absolute z-10 bg-white dark:bg-black w-full justify-between gap-x-3 items-center p-5">
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color={colorScheme === "dark" ? "white" : "black"} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => navigation.navigate("search-training", { search })}
          className="focus:border-blue-600 rounded-lg flex-row justify-between flex-1 items-center border border-blue-600 dark:border-white"
        >
          <Text className={`flex-1 font-[Jost] p-2 ${search ? "text-black dark:text-white" : "text-gray-500 dark:text-neutral-300"}`}>
            {search ? search : t("tapaksuci.search_training")}
          </Text>
        </TouchableOpacity>
      </View>
      <View className="bg-gray-100 flex-1 gap-y-3 dark:bg-neutral-900 pt-[80px] px-3 w-full h-full">
        <SearchMartialArtList search={search} />
      </View>
    </>
  );
}
