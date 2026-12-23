import { Platform } from "react-native";
import type { ImagePickerAsset } from "expo-image-picker";

/**
 * Menambahkan file media (foto atau video) hasil ImagePicker ke FormData secara kompatibel
 * baik di Android/iOS native maupun di browser/iPhone PWA.
 */
export const appendMediaToFormData = async (
  formData: FormData,
  fieldName: string,
  asset: ImagePickerAsset,
  defaultName = "media.bin",
  defaultMime = "application/octet-stream"
) => {
  const filename = asset.fileName || defaultName;
  const mimeType = asset.mimeType || defaultMime;

  if (Platform.OS === "web") {
    const webFile = (asset as any).file as File | undefined;
    if (webFile instanceof File) {
      formData.append(fieldName, webFile, webFile.name || filename);
      return;
    }
    const response = await fetch(asset.uri);
    const blob = await response.blob();
    formData.append(fieldName, blob, filename);
    return;
  }

  formData.append(fieldName, {
    uri: asset.uri,
    name: filename,
    type: mimeType,
  } as any);
};

export const appendImageToFormData = async (
  formData: FormData,
  fieldName: string,
  asset: ImagePickerAsset
) => appendMediaToFormData(formData, fieldName, asset, "profile.jpg", "image/jpeg");
