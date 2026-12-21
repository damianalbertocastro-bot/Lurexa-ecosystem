import React from "react";
import { Slot } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { MobileLocaleProvider } from "../src/i18n/mobile-locale";

// Cast to bypass React 18/19 type mismatch between expo packages and root @types/react
const SafeAreaRoot = SafeAreaProvider as unknown as React.ComponentType<{
  children?: React.ReactNode;
}>;
const RouterSlot = Slot as unknown as React.ComponentType<Record<string, unknown>>;

export default function RootLayout() {
  return (
    <SafeAreaRoot>
      <MobileLocaleProvider>
        <StatusBar style="light" />
        <RouterSlot />
      </MobileLocaleProvider>
    </SafeAreaRoot>
  );
}
