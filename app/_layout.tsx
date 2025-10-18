import { Stack } from "expo-router";
import "react-native-get-random-values";
import "../polyfills/globals"; // Importar polyfills para Solana

export default function RootLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  );
}
