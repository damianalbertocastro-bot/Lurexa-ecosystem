import React, { useRef, useState } from "react";
import { StyleSheet, Text, View, TouchableOpacity } from "react-native";
import { nativeColors } from "@lurexa/tokens/native";
import { useMobileLocale } from "../i18n/mobile-locale";

const colors = nativeColors.dark;

export interface SpokenEvidenceRecorderProps {
  onRecordingComplete?: (audioRef: string, durationMs: number) => void;
  disabled?: boolean;
}

export const SpokenEvidenceRecorder: React.FC<SpokenEvidenceRecorderProps> = ({
  onRecordingComplete,
  disabled = false,
}) => {
  const { locale } = useMobileLocale();
  const isEs = locale === "es";
  const [isRecording, setIsRecording] = useState(false);
  const [hasRecorded, setHasRecorded] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startedAtRef = useRef<number | null>(null);

  const toggleRecording = () => {
    if (disabled) return;

    if (!isRecording) {
      startedAtRef.current = Date.now();
      setIsRecording(true);
      setHasRecorded(false);
      setElapsedMs(0);
      return;
    }

    const durationMs = Math.max(500, startedAtRef.current ? Date.now() - startedAtRef.current : 1000);
    startedAtRef.current = null;
    setIsRecording(false);
    setHasRecorded(true);
    setElapsedMs(durationMs);
    onRecordingComplete?.("local_preview_sample", durationMs);
  };

  return (
    <View style={styles.container}>
      <View style={styles.previewBadge}>
        <Text style={styles.previewBadgeText}>
          {isEs ? "Vista previa de audio móvil" : "Mobile Audio Preview"}
        </Text>
      </View>

      <View style={styles.visualizerContainer}>
        {isRecording ? (
          <View style={styles.waveformRow}>
            {[18, 36, 24, 48, 30, 42, 22, 50, 32, 38, 44, 26].map((h, i) => (
              <View key={i} style={[styles.waveBar, { height: h }]} />
            ))}
          </View>
        ) : (
          <Text style={styles.statusText}>
            {hasRecorded
              ? isEs
                ? `Muestra de vista previa lista (${(elapsedMs / 1000).toFixed(1)}s) ✓`
                : `Preview take ready (${(elapsedMs / 1000).toFixed(1)}s) ✓`
              : isEs
              ? "Toca para iniciar y vuelve a tocar para detener"
              : "Tap to start speaking, tap again to stop"}
          </Text>
        )}
      </View>

      <Text style={styles.honestNote}>
        {isEs
          ? "La captura nativa del micrófono está en modo vista previa; no se sube audio desde este prototipo."
          : "Native microphone upload is in preview mode; no audio leaves this device in this prototype."}
      </Text>

      <TouchableOpacity
        style={[
          styles.recordButton,
          isRecording && styles.recordButtonActive,
          disabled && styles.recordButtonDisabled,
        ]}
        onPress={toggleRecording}
        disabled={disabled}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={
          isRecording
            ? isEs
              ? "Detener vista previa"
              : "Stop speaking preview"
            : hasRecorded
            ? isEs
              ? "Grabar de nuevo"
              : "Record again"
            : isEs
            ? "Empezar a hablar"
            : "Start speaking"
        }
      >
        <Text style={styles.buttonText}>
          {isRecording
            ? isEs
              ? "Detener vista previa"
              : "Stop Preview"
            : hasRecorded
            ? isEs
              ? "Grabar de nuevo"
              : "Record Again"
            : isEs
            ? "Empezar a hablar"
            : "Start Speaking"}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  previewBadge: {
    alignSelf: "flex-start",
    backgroundColor: colors.infoSurface,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    borderRadius: 9999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 8,
  },
  previewBadgeText: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  visualizerContainer: {
    height: 64,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  waveformRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    height: 56,
  },
  waveBar: {
    width: 4,
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  statusText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  honestNote: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    marginBottom: 14,
  },
  recordButton: {
    backgroundColor: colors.primary,
    minHeight: 48,
    minWidth: 180,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 9999,
    alignItems: "center",
    justifyContent: "center",
  },
  recordButtonActive: {
    backgroundColor: colors.destructive,
  },
  recordButtonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "800",
  },
});
