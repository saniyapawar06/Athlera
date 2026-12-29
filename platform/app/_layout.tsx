import { useAppFonts } from "../ui/hooks/use-app-fonts";
import { StatusBar, View } from "react-native";
import { colors } from "../ui/theme";
import { Stack } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
export default function Layout() {
  const [loaded, error] = useAppFonts();
  if (!loaded && !error)
    return <View style={{ flex: 1, backgroundColor: colors.surface }} />;
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.surface },
        }}
      />
    </SafeAreaProvider>
  );
}
