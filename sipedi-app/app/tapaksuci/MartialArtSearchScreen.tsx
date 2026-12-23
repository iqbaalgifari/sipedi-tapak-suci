import { ShowToast } from "@/components/ui/utils/ShowToast";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useColorScheme, TextInput, TouchableOpacity, View } from "react-native";

type RootStackParamList = {
  "training-catalog": {
    search: string;
  };
};

type SearchTrainingParams = {
  search?: string;
};

export default function MartialArtSearchScreen() {
  const route = useRoute();
  const { search } = (route.params as SearchTrainingParams) || {};
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const colorScheme = useColorScheme();
  const { t } = useTranslation();
  const [trainingName, setTrainingName] = useState<string>("");

  useEffect(() => {
    setTrainingName(search ? search : "");
  }, [search]);

  const submitSearch = () => {
    const q = trainingName.trim();
    if (!q.length) {
      ShowToast("info", t("toast.information"), t("search_training.blank_field"));
      return;
    }
    navigation.navigate("training-catalog", { search: q });
  };

  return (
    <View className="flex-row absolute z-10 bg-white dark:bg-black w-full justify-between gap-x-3 items-center p-5">
      <TouchableOpacity onPress={() => navigation.goBack()}>
        <Ionicons name="arrow-back" size={24} color={colorScheme === "dark" ? "white" : "black"} />
      </TouchableOpacity>
      <View className="focus:border-blue-600 rounded-lg flex-row justify-between flex-1 items-center border border-blue-500 dark:border-white">
        <TextInput
          value={trainingName}
          onChangeText={(text) => setTrainingName(text)}
          onSubmitEditing={submitSearch}
          placeholder={t("tapaksuci.search_training")}
          placeholderTextColor={colorScheme === "dark" ? "#cbd5e1" : "gray"}
          className="flex-1 text-black dark:text-white font-[Jost] p-2"
        />
        <View className="flex-row justify-end items-center gap-x-1.5">
          {trainingName.length ? (
            <TouchableOpacity onPress={() => setTrainingName("")}>
              <Ionicons name="close" size={24} color={colorScheme === "dark" ? "white" : "black"} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity className="p-2 bg-blue-600 dark:bg-white rounded-r-md" onPress={submitSearch}>
            <Ionicons name="search" size={24} color={colorScheme === "dark" ? "black" : "white"} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
