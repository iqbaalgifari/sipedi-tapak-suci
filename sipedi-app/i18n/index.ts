import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import translationIdn from "./translation/localization_id.json";

const resources = {
  "id-ID": { translation: translationIdn },
};

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    lng: "id-ID",
    fallbackLng: "id-ID",
    interpolation: {
      escapeValue: false,
    },
  });
}

export default i18n;
