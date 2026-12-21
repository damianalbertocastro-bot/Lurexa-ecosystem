import React from "react";
import { Redirect } from "expo-router";

// Cast to bypass React 18/19 type mismatch between expo-router and root @types/react
const RouterRedirect = Redirect as unknown as React.ComponentType<{ href: string }>;

export default function MobileIndexRoute() {
  return <RouterRedirect href="/(student)/learn" />;
}
