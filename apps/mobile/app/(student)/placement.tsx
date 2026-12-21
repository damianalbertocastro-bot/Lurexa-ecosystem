import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { CefrLevel } from "@lurexa/types";
import { nativeColors } from "@lurexa/tokens/native";
import { SpokenEvidenceRecorder } from "../../src/components/SpokenEvidenceRecorder";
import { UpgradeRecommendationCard } from "../../src/components/UpgradeRecommendationCard";
import { useMobileLocale } from "../../src/i18n/mobile-locale";

const colors = nativeColors.dark;
const SafeAreaContainer = SafeAreaView as unknown as React.ComponentType<Record<string, unknown>>;

export default function NativePlacementScreen() {
  const { locale } = useMobileLocale();
  const isEs = locale === "es";
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [selectedSyntaxOption, setSelectedSyntaxOption] = useState<string | null>(null);
  const [recordedAudio, setRecordedAudio] = useState<boolean>(false);
  const [evaluatedCefr, setEvaluatedCefr] = useState<CefrLevel | null>(null);

  const handleNextStep = () => {
    if (currentStep === 1 && selectedSyntaxOption) {
      setCurrentStep(2);
    } else if (currentStep === 2 && recordedAudio) {
      // Honest syntax check: "drinks" matches 3rd-person singular agreement
      setEvaluatedCefr(selectedSyntaxOption === "opt2" ? "A2" : "A1");
      setCurrentStep(3);
    }
  };

  return (
    <SafeAreaContainer style={styles.safeArea} edges={["top"]}>
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        <View style={styles.productBar}>
          <View style={styles.productGlyph} />
          <View>
            <Text style={styles.productMaster}>Lurexa</Text>
            <Text style={styles.productName}>{isEs ? "Diagnóstico" : "Diagnostic"}</Text>
          </View>
        </View>

        <View style={styles.previewBanner}>
          <Text style={styles.previewBannerText}>
            {isEs ? "Vista previa móvil provisional" : "Provisional Mobile Preview"}
          </Text>
        </View>

        <View style={styles.header}>
          <Text style={styles.badgeText}>
            {isEs ? "Ubicación multimodal" : "Multi-Modal Placement"}
          </Text>
          <Text style={styles.title}>
            {isEs ? "Diagnóstico MCER de inglés" : "CEFR English Diagnostic"}
          </Text>
          <Text style={styles.subtitle}>
            {currentStep === 3
              ? isEs
                ? "Tu resultado provisional está listo."
                : "Your provisional preview result is ready."
              : isEs
              ? `Paso ${currentStep} de 2 • Chequeo rápido`
              : `Step ${currentStep} of 2 • Fast level check`}
          </Text>
        </View>

        {currentStep === 1 && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>
              {isEs ? "PREGUNTA DE SINTAXIS" : "WRITTEN SYNTAX QUESTION"}
            </Text>
            <Text style={styles.questionText}>
              {isEs
                ? "Elige la forma correcta para completar la oración:"
                : "Choose the correct phrase to complete the sentence:"}
            </Text>
            <Text style={styles.promptSentence}>
              “Every morning, Maria _______ coffee before work.”
            </Text>

            <View style={styles.optionsList}>
              {[
                { id: "opt1", text: "drink" },
                { id: "opt2", text: "drinks" },
                { id: "opt3", text: "is drink" },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.id}
                  style={[
                    styles.optionButton,
                    selectedSyntaxOption === opt.id && styles.optionButtonSelected,
                  ]}
                  onPress={() => setSelectedSyntaxOption(opt.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selectedSyntaxOption === opt.id }}
                >
                  <Text
                    style={[
                      styles.optionText,
                      selectedSyntaxOption === opt.id && styles.optionTextSelected,
                    ]}
                  >
                    {opt.text}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[styles.nextButton, !selectedSyntaxOption && styles.buttonDisabled]}
              disabled={!selectedSyntaxOption}
              onPress={handleNextStep}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.nextButtonText,
                  !selectedSyntaxOption && styles.buttonDisabledText,
                ]}
              >
                {isEs ? "Continuar a práctica oral →" : "Continue to Spoken Prompt →"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {currentStep === 2 && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>
              {isEs ? "ESTÍMULO ORAL" : "SPOKEN PHONEMIC PROMPT"}
            </Text>
            <Text style={styles.questionText}>
              {isEs ? "Lee esta oración en voz alta:" : "Read this sentence out loud clearly:"}
            </Text>
            <Text style={styles.phraseText}>
              “These students speak English with great confidence.”
            </Text>
            <Text style={styles.phoneticGuide}>
              {isEs
                ? "Enfoque: retención de /s/ final e inicio de grupos consonánticos"
                : "Targeting /s/ coda retention & consonant cluster onset"}
            </Text>

            <View style={styles.recorderContainer}>
              <SpokenEvidenceRecorder onRecordingComplete={() => setRecordedAudio(true)} />
            </View>

            <TouchableOpacity
              style={[styles.nextButton, !recordedAudio && styles.buttonDisabled]}
              disabled={!recordedAudio}
              onPress={handleNextStep}
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.nextButtonText,
                  !recordedAudio && styles.buttonDisabledText,
                ]}
              >
                {isEs ? "Ver nivel provisional →" : "Show Provisional Level →"}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {currentStep === 3 && evaluatedCefr && (
          <View style={styles.resultsContainer}>
            <View style={styles.levelCard}>
              <Text style={styles.levelCardEyebrow}>
                {isEs ? "VISTA PREVIA PROVISIONAL" : "PROVISIONAL MOBILE PREVIEW"}
              </Text>
              <Text style={styles.levelCardLevel}>{evaluatedCefr}</Text>
              <Text style={styles.levelCardDesc}>
                {evaluatedCefr === "A2"
                  ? isEs
                    ? "Acierto en concordancia de 3ra persona ('drinks'). Para una ubicación completa A1–C2, realiza la evaluación diagnóstica en la web."
                    : "Matched 3rd-person singular agreement ('drinks'). Take the full diagnostic on web for calibrated A1–C2 placement."
                  : isEs
                  ? "Base A1 sugerida: practica concordancia de presente simple ('Maria drinks') y completa la evaluación en la web."
                  : "Suggested A1 start: review present simple agreement ('Maria drinks') and complete full placement on web."}
              </Text>

              <View style={styles.transferSummary}>
                <Text style={styles.transferSummaryTitle}>
                  {isEs
                    ? "Notas de transferencia L1 (muestra):"
                    : "L1 Transfer Focus Notes (Sample):"}
                </Text>
                <Text style={styles.transferBullet}>
                  • {isEs ? "Inicio /s/ + consonante sin /e/ inicial" : "/s/ cluster onset clarity without prosthetic /e/"}
                </Text>
                <Text style={styles.transferBullet}>
                  • {isEs ? "Marcador final -s en tercera persona" : "Final -s marking on 3rd-person verbs"}
                </Text>
              </View>
            </View>

            <UpgradeRecommendationCard
              currentTier="BASIC"
              targetTier="ULTRA"
              reason={
                isEs
                  ? "Tu nivel no depende de tu plan. Ultra añade más minutos de voz y sincronización extendida cuando decidas ampliar tu práctica."
                  : "Your CEFR level never depends on your plan. Ultra adds extra speaking minutes and cross-product tools whenever you want more practice."
              }
              onUpgradePress={(tier) =>
                Alert.alert(
                  isEs ? "Planes en la web" : "Plans on Web",
                  isEs
                    ? `Los detalles del plan ${tier} están disponibles en lurexa.org/pricing.`
                    : `Details for the ${tier} plan are available at lurexa.org/pricing.`,
                )
              }
            />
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
    backgroundColor: colors.warningSurface,
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.4)",
    borderRadius: 9999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 12,
  },
  previewBannerText: { color: colors.warning, fontSize: 11, fontWeight: "700" },
  header: { marginBottom: 20 },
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
    marginBottom: 20,
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: colors.textMuted,
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  questionText: { fontSize: 14, color: colors.textSecondary, marginBottom: 8 },
  promptSentence: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.ink,
    marginBottom: 16,
    backgroundColor: "rgba(124, 77, 255, 0.14)",
    padding: 12,
    borderRadius: 12,
  },
  phraseText: { fontSize: 17, fontWeight: "800", color: colors.ink, marginBottom: 6 },
  phoneticGuide: {
    fontSize: 12,
    color: colors.textSecondary,
    fontStyle: "italic",
    marginBottom: 14,
  },
  optionsList: { gap: 10, marginBottom: 20 },
  optionButton: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 48,
    padding: 14,
    borderRadius: 14,
    justifyContent: "center",
  },
  optionButtonSelected: {
    borderColor: colors.accent,
    backgroundColor: colors.infoSurface,
  },
  optionText: { color: colors.ink, fontSize: 15, fontWeight: "600" },
  optionTextSelected: { color: colors.accent, fontWeight: "800" },
  recorderContainer: { marginVertical: 14 },
  nextButton: {
    backgroundColor: colors.primary,
    minHeight: 50,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonDisabled: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonDisabledText: { color: colors.textMuted },
  nextButtonText: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  resultsContainer: { marginBottom: 30 },
  levelCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
    alignItems: "center",
  },
  levelCardEyebrow: { color: colors.warning, fontSize: 11, fontWeight: "800", letterSpacing: 1 },
  levelCardLevel: { color: colors.ink, fontSize: 44, fontWeight: "900", marginVertical: 4 },
  levelCardDesc: { color: colors.textSecondary, fontSize: 13, textAlign: "center", lineHeight: 19 },
  transferSummary: {
    marginTop: 16,
    alignSelf: "stretch",
    backgroundColor: colors.warningSurface,
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.35)",
    padding: 12,
    borderRadius: 12,
  },
  transferSummaryTitle: { color: colors.warning, fontSize: 12, fontWeight: "800", marginBottom: 4 },
  transferBullet: { color: colors.ink, fontSize: 12, marginTop: 2 },
});
