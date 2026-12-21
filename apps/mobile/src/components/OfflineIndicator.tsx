import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { nativeColors } from "@lurexa/tokens/native";
import { useMobileLocale } from "../i18n/mobile-locale";

const colors = nativeColors.dark;

export interface OfflineIndicatorProps {
  isOnline?: boolean;
  queuedSyncCount?: number;
  cachedModulesCount?: number;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  isOnline = true,
  queuedSyncCount = 0,
  cachedModulesCount = 1,
}) => {
  const { locale } = useMobileLocale();
  const isEs = locale === "es";

  if (isOnline && queuedSyncCount === 0) {
    return null;
  }

  return (
    <View style={[styles.container, isOnline ? styles.syncingContainer : styles.offlineContainer]}>
      <View
        style={[
          styles.dot,
          { backgroundColor: isOnline ? colors.info : colors.warning },
        ]}
      />
      <View style={styles.textContainer}>
        <Text style={styles.primaryText}>
          {isOnline
            ? isEs
              ? `Sincronizando ${queuedSyncCount} acciones pendientes...`
              : `Syncing ${queuedSyncCount} pending offline learning actions...`
            : isEs
            ? `Modo sin conexión activo • ${cachedModulesCount} módulo en caché`
            : `Offline Mode Active • ${cachedModulesCount} Module Cached`}
        </Text>
        <Text style={styles.secondaryText}>
          {isOnline
            ? isEs
              ? "Persistencia de Lurexa Core en progreso"
              : "Lurexa Core persistence in progress"
            : isEs
            ? "La evidencia se sincronizará al recuperar conexión"
            : "Evidence will automatically sync when connection restores"}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 12,
    gap: 10,
  },
  offlineContainer: {
    backgroundColor: colors.warningSurface,
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.35)",
  },
  syncingContainer: {
    backgroundColor: colors.infoSurface,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.warning,
  },
  textContainer: {
    flex: 1,
  },
  primaryText: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "700",
  },
  secondaryText: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: "400",
  },
});
