import React from "react";
import { Tabs } from "expo-router";
import { Text } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { nativeColors } from "@lurexa/tokens/native";
import { useMobileLocale } from "../../src/i18n/mobile-locale";

const colors = nativeColors.dark;

// Cast to bypass React 18/19 mismatch between expo-router and root @types/react
const TabsNavigator = Tabs as unknown as React.ComponentType<Record<string, unknown>> & {
  Screen: React.ComponentType<Record<string, unknown>>;
};

export default function StudentLayout() {
  const insets = useSafeAreaInsets();
  const { locale } = useMobileLocale();
  const isEs = locale === "es";

  return (
    <TabsNavigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 60 + insets.bottom,
          paddingBottom: Math.max(8, insets.bottom),
          paddingTop: 8,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
        },
      }}
    >
      <TabsNavigator.Screen
        name="learn"
        options={{
          title: isEs ? "Aprender" : "Learn",
          tabBarIcon: ({ color }: { color: string }) => <Text style={{ color, fontSize: 18 }}>📚</Text>,
        }}
      />
      <TabsNavigator.Screen
        name="coach"
        options={{
          title: "Coach",
          tabBarIcon: ({ color }: { color: string }) => <Text style={{ color, fontSize: 18 }}>🗣️</Text>,
        }}
      />
      <TabsNavigator.Screen
        name="tutor"
        options={{
          title: "Tutor",
          tabBarIcon: ({ color }: { color: string }) => <Text style={{ color, fontSize: 18 }}>🤖</Text>,
        }}
      />
      <TabsNavigator.Screen
        name="placement"
        options={{
          title: isEs ? "Nivel" : "Placement",
          tabBarIcon: ({ color }: { color: string }) => <Text style={{ color, fontSize: 18 }}>🎯</Text>,
        }}
      />
    </TabsNavigator>
  );
}
