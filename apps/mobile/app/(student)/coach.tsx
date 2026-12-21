import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { PhonemicAlignmentSegment } from "@lurexa/types";
import { nativeColors } from "@lurexa/tokens/native";
import { SpokenEvidenceRecorder } from "../../src/components/SpokenEvidenceRecorder";
import { PhonemicWaveform } from "../../src/components/PhonemicWaveform";
import { OfflineIndicator } from "../../src/components/OfflineIndicator";
import { useMobileLocale } from "../../src/i18n/mobile-locale";

const colors = nativeColors.dark;
const SafeAreaContainer = SafeAreaView as unknown as React.ComponentType<Record<string, unknown>>;

const SAMPLE_SEGMENTS: PhonemicAlignmentSegment[] = [
  {
    word: "These",
    expectedIpa: "ðiːz",
    observedIpa: "ðiːz",
    isStressed: true,
    isTransferPoint: false,
    score: 0.94,
    startTimeMs: 0,
    endTimeMs: 400,
  },
  {
    word: "students",
    expectedIpa: "ˈstjuːdnts",
    observedIpa: "ˈestjuːdnts",
    isStressed: true,
    isTransferPoint: true,
    transferCategory: "s_cluster_epenthesis",
    score: 0.72,
    startTimeMs: 410,
    endTimeMs: 950,
  },
  {
    word: "speak",
    expectedIpa: "spiːk",
    observedIpa: "spiːk",
    isStressed: false,
    isTransferPoint: false,
    score: 0.88,
    startTimeMs: 960,
    endTimeMs: 1300,
  },
  {
    word: "English",
    expectedIpa: "ˈɪŋɡlɪʃ",
    observedIpa: "ˈɪŋɡlɪʃ",
    isStressed: true,
    isTransferPoint: false,
    score: 0.91,
    startTimeMs: 1310,
    endTimeMs: 1800,
  },
];

export default function NativeCoachScreen() {
  const { locale } = useMobileLocale();
  const isEs = locale === "es";
  const [recordedAudio, setRecordedAudio] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    score: number;
    phoneme: string;
    tip: string;
  } | null>(null);

  const handleRecordingComplete = (audioRef: string) => {
    setRecordedAudio(audioRef);
    setFeedback(null);
  };

  const handleEvaluate = () => {
    if (!recordedAudio) return;
    setFeedback({
      score: 86,
      phoneme: isEs ? "Ejemplo: epéntesis inicial /s/" : "Sample: s-cluster onset",
      tip: isEs
        ? "Vista previa de muestra: inicia directo en 's-tudents' sin añadir 'e' inicial. El análisis acústico real se ejecuta en Lurexa Coach web."
        : "Sample walkthrough: begin right on 's-tudents' rather than 'es-tudents'. Live acoustic alignment runs on Lurexa Coach web.",
    });
  };

  return (
    <SafeAreaContainer style={styles.safeArea} edges={["top"]}>
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        <View style={styles.productBar}>
          <View style={styles.productGlyph} />
          <View>
            <Text style={styles.productMaster}>Lurexa</Text>
            <Text style={styles.productName}>Coach</Text>
          </View>
        </View>

        <OfflineIndicator isOnline={true} queuedSyncCount={0} cachedModulesCount={1} />

        <View style={styles.previewBanner}>
          <Text style={styles.previewBannerText}>
            {isEs
              ? "Vista previa de fonética guiada (alineación de muestra)"
              : "Guided Phonetics Preview (Sample Alignment)"}
          </Text>
        </View>

        <View style={styles.header}>
          <Text style={styles.badgeText}>
            {isEs ? "Voz • Transferencia L1 Caribe" : "Voice • Caribbean L1 Transfer"}
          </Text>
          <Text style={styles.title}>
            {isEs ? "Fluidez oral y fonética" : "Spoken Fluency & Phonetics"}
          </Text>
          <Text style={styles.subtitle}>
            {isEs
              ? "Enfoque: retención de /-s/ final e inicio sin /e/"
              : "Target: Final /-s/ retention & vowel timing"}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>{isEs ? "FRASE DE PRÁCTICA" : "PRACTICE PHRASE"}</Text>
          <Text style={styles.phraseText}>
            “These students speak English with great confidence.”
          </Text>
          <Text style={styles.phoneticGuide}>
            [ðiːz ˈstjuːdnts spiːk ˈɪŋɡlɪʃ wɪð ɡreɪt ˈkɑːnfɪdəns]
          </Text>
        </View>

        <View style={styles.sectionMargin}>
          <SpokenEvidenceRecorder onRecordingComplete={handleRecordingComplete} />
        </View>

        {recordedAudio && (
          <View style={styles.sectionMargin}>
            <TouchableOpacity
              style={styles.evalBtn}
              onPress={handleEvaluate}
              accessibilityRole="button"
              accessibilityLabel={
                isEs ? "Ver alineación de muestra" : "Show sample phonemic alignment"
              }
            >
              <Text style={styles.evalBtnText}>
                {isEs ? "Ver alineación de muestra →" : "Show Sample Alignment →"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {feedback && (
          <View style={styles.sectionMargin}>
            <PhonemicWaveform segments={SAMPLE_SEGMENTS} />

            <View style={styles.feedbackCard}>
              <View style={styles.feedbackHeader}>
                <Text style={styles.scoreText}>
                  {isEs ? `${feedback.score}% muestra` : `${feedback.score}% sample`}
                </Text>
                <Text style={styles.phonemeBadge}>{feedback.phoneme}</Text>
              </View>
              <Text style={styles.feedbackTip}>{feedback.tip}</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaContainer>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  container: { flex: 1, backgroundColor: colors.canvas },
  contentContainer: { padding: 20, paddingBottom: 32 },
  productBar: { marginBottom: 14, flexDirection: "row", alignItems: "center", gap: 10 },
  productGlyph: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.primary,
    borderRightWidth: 10,
    borderRightColor: colors.accent,
  },
  productMaster: {
    color: colors.ink,
    fontSize: 17,
    lineHeight: 17,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  productName: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1.5,
    marginTop: 3,
  },
  previewBanner: {
    alignSelf: "flex-start",
    backgroundColor: colors.infoSurface,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    borderRadius: 9999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 12,
  },
  previewBannerText: { color: colors.info, fontSize: 11, fontWeight: "700" },
  header: { marginBottom: 16 },
  badgeText: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  title: { fontSize: 24, fontWeight: "800", color: colors.ink },
  subtitle: { fontSize: 14, color: colors.textSecondary, marginTop: 3 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: colors.textMuted,
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  phraseText: { fontSize: 18, fontWeight: "800", color: colors.ink, lineHeight: 26 },
  phoneticGuide: { fontSize: 12, color: colors.textSecondary, marginTop: 8, fontStyle: "italic" },
  sectionMargin: { marginBottom: 16 },
  evalBtn: {
    backgroundColor: colors.primary,
    minHeight: 50,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  evalBtnText: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  feedbackCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.info,
    marginTop: 12,
    marginBottom: 24,
  },
  feedbackHeader: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  scoreText: { fontSize: 16, fontWeight: "900", color: colors.accent },
  phonemeBadge: {
    fontSize: 11,
    fontWeight: "800",
    color: colors.info,
    backgroundColor: colors.infoSurface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: "hidden",
  },
  feedbackTip: { fontSize: 13, color: colors.textSecondary, lineHeight: 20 },
});
