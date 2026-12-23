import { launchImageLibraryAsync, requestMediaLibraryPermissionsAsync } from "expo-image-picker";

/** Native: asks for gallery access, lets the admin crop to the catalog ratio and returns a local URI. */
export async function pickImage() {
  const permission = await requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error("Pristup galeriji nije dozvoljen.");
  const result = await launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [8, 9],
    quality: 0.85,
  });
  return result.canceled ? undefined : result.assets[0]?.uri;
}
