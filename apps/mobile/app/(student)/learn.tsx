import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  Alert,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { nativeColors } from "@lurexa/tokens/native";
import { OfflineIndicator } from "../../src/components/OfflineIndicator";
import { SpokenEvidenceRecorder } from "../../src/components/SpokenEvidenceRecorder";
import { useMobileLocale } from "../../src/i18n/mobile-locale";

const colors = nativeColors.dark;
const SafeAreaContainer = SafeAreaView as unknown as React.ComponentType<Record<string, unknown>>;

const WAVE_BARS = [10, 18, 28, 16, 22, 34, 14, 24, 30, 12, 20, 36, 18, 26, 14, 32, 20, 28, 16, 24, 12, 30, 18, 26, 14];

export default function NativeLearnScreen() {
  const router = useRouter();
  const { locale, setLocale } = useMobileLocale();
  const isEs = locale === "es";

  const [lessonExpanded, setLessonExpanded] = useState(false);
  const [currentCardIndex, setCurrentCardIndex] = useState<number>(0);
  const [selectedSyntaxOption, setSelectedSyntaxOption] = useState<string | null>(null);
  const [spokenRecorded, setSpokenRecorded] = useState<boolean>(false);
  const [completed, setCompleted] = useState<boolean>(false);
  const [showInsights, setShowInsights] = useState<boolean>(false);
  const isOnline = true;
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  const progressPct = completed
    ? 100
    : currentCardIndex === 2 && spokenRecorded
    ? 92
    : currentCardIndex === 2
    ? 67
    : currentCardIndex === 1
    ? 35
    : lessonExpanded
    ? 15
    : 65;

  const handleMarkComplete = () => {
    setCompleted(true);
    setPendingSyncCount((c) => c + 1);
    Alert.alert(
      isEs ? "Guardado en vista previa local" : "Saved in Local Preview",
      isEs
        ? "Tu lección quedó guardada localmente en este dispositivo. Inicia sesión en la web de Lurexa Learn para sincronizar con tu Modelo del Aprendiz."
        : "Your lesson take is saved locally on this device. Sign in on Lurexa Learn web to sync verified evidence to your Learner Model.",
    );
  };

  return (
    <SafeAreaContainer style={styles.safeArea} edges={["top"]}>
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {/* Header matching approved mobile Learn mockup */}
        <View style={styles.topHeader}>
          <View style={styles.brandGroup}>
            <View style={styles.productGlyph} />
            <View>
              <Text style={styles.brandTitle}>Lurexa Learn</Text>
              <View style={styles.statusRow}>
                <View style={styles.onlineDot} />
                <Text style={styles.statusLabel}>
                  {isEs ? "Listo sin conexión" : "Offline ready"}
                </Text>
              </View>
            </View>
          </View>

          <View
            style={styles.localeToggle}
            accessibilityRole="tablist"
            accessibilityLabel={isEs ? "Selector de idioma" : "Language selector"}
          >
            <TouchableOpacity
              style={[styles.localeOption, !isEs && styles.localeOptionActive]}
              onPress={() => setLocale("en")}
              accessibilityRole="tab"
              accessibilityState={{ selected: !isEs }}
              accessibilityLabel="Switch language to English"
            >
              <Text style={[styles.localeOptionText, !isEs && styles.localeOptionTextActive]}>
                EN
              </Text>
            </TouchableOpacity>
            <Text style={styles.localeDivider}>/</Text>
            <TouchableOpacity
              style={[styles.localeOption, isEs && styles.localeOptionActive]}
              onPress={() => setLocale("es")}
              accessibilityRole="tab"
              accessibilityState={{ selected: isEs }}
              accessibilityLabel="Cambiar idioma a español"
            >
              <Text style={[styles.localeOptionText, isEs && styles.localeOptionTextActive]}>
                ES
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <OfflineIndicator
          isOnline={isOnline}
          queuedSyncCount={pendingSyncCount}
          cachedModulesCount={1}
        />

        {/* Card 1: Today's Lesson Hero */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={styles.heroTextBlock}>
              <Text style={styles.heroTitle}>
                {isEs ? "Hoy: Preséntate" : "Today: Introducing Yourself"}
              </Text>
              <Text style={styles.heroMeta}>
                {isEs ? "Nivel A1 · 8 min" : "Level A1 · 8 min"}
              </Text>
            </View>
            <View style={styles.milestoneBadge} accessibilityElementsHidden>
              <Text style={styles.milestoneGlyph}>🏅</Text>
            </View>
          </View>

          <Text style={styles.progressLabel}>
            {isEs ? `${progressPct}% completado` : `${progressPct}% completed`}
          </Text>
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: progressPct }}
          >
            <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
          </View>

          <TouchableOpacity
            style={styles.primaryCta}
            onPress={() => setLessonExpanded((prev) => !prev)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={
              isEs
                ? lessonExpanded
                  ? "Ocultar pasos de la lección"
                  : "Continuar lección"
                : lessonExpanded
                ? "Hide lesson steps"
                : "Continue lesson"
            }
          >
            <Text style={styles.primaryCtaText}>
              {lessonExpanded
                ? isEs
                  ? "Ocultar lección ↑"
                  : "Hide lesson ↑"
                : completed
                ? isEs
                  ? "Repasar lección →"
                  : "Review lesson →"
                : isEs
                ? "Continuar lección →"
                : "Continue lesson →"}
            </Text>
          </TouchableOpacity>

          {lessonExpanded && (
            <View style={styles.inlineLesson}>
              <View style={styles.segmentedProgressRow}>
                {[0, 1, 2].map((idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.segmentBar,
                      currentCardIndex >= idx && styles.segmentBarActive,
                    ]}
                  />
                ))}
              </View>

              {currentCardIndex === 0 && (
                <View style={styles.stepBox}>
                  <Text style={styles.cardLabel}>
                    {isEs ? "PASO 1 DE 3 • CONCEPTO" : "STEP 1 OF 3 • CONCEPT"}
                  </Text>
                  <Text style={styles.cardTitle}>
                    {isEs ? "Saluda con confianza" : "Say hello with confidence"}
                  </Text>
                  <Text style={styles.cardBody}>
                    {isEs
                      ? "Usa “I’m…” para decir tu nombre y “Nice to meet you” al saludar por primera vez."
                      : "Use “I’m…” to share your name and “Nice to meet you” when you greet someone for the first time."}
                  </Text>

                  <View style={styles.exampleBox}>
                    <Text style={styles.exampleTitle}>
                      {isEs ? "Frase clave:" : "Key Expression:"}
                    </Text>
                    <Text style={styles.examplePhrase}>“Hi, I&apos;m Ana. Nice to meet you.”</Text>
                    <Text style={styles.examplePhonetics}>[haɪ aɪm ˈɑːnə naɪs tuː miːt juː]</Text>
                  </View>

                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => setCurrentCardIndex(1)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.actionButtonText}>
                      {isEs ? "Siguiente: práctica →" : "Next: Practice Check →"}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {currentCardIndex === 1 && (
                <View style={styles.stepBox}>
                  <Text style={styles.cardLabel}>
                    {isEs ? "PASO 2 DE 3 • SINTAXIS" : "STEP 2 OF 3 • SYNTAX DRILL"}
                  </Text>
                  <Text style={styles.cardTitle}>
                    {isEs ? "Completa la presentación" : "Complete the introduction"}
                  </Text>
                  <Text style={styles.syntaxPrompt}>“Hello Carlos! _______ meet you.”</Text>

                  <View style={styles.optionsContainer}>
                    {[
                      { id: "o1", text: "Nice to" },
                      { id: "o2", text: "Good of" },
                      { id: "o3", text: "Fine to" },
                    ].map((opt) => (
                      <TouchableOpacity
                        key={opt.id}
                        style={[
                          styles.optionBtn,
                          selectedSyntaxOption === opt.id && styles.optionBtnSelected,
                        ]}
                        onPress={() => setSelectedSyntaxOption(opt.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selectedSyntaxOption === opt.id }}
                      >
                        <Text
                          style={[
                            styles.optionBtnText,
                            selectedSyntaxOption === opt.id && styles.optionBtnTextSelected,
                          ]}
                        >
                          {opt.text}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <View style={styles.cardNavRow}>
                    <TouchableOpacity
                      style={styles.prevBtn}
                      onPress={() => setCurrentCardIndex(0)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.prevBtnText}>{isEs ? "← Atrás" : "← Back"}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.nextBtn, !selectedSyntaxOption && styles.buttonDisabled]}
                      disabled={!selectedSyntaxOption}
                      onPress={() => setCurrentCardIndex(2)}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          styles.nextBtnText,
                          !selectedSyntaxOption && styles.buttonDisabledText,
                        ]}
                      >
                        {isEs ? "Siguiente: voz →" : "Next: Spoken Drill →"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {currentCardIndex === 2 && (
                <View style={styles.stepBox}>
                  <Text style={styles.cardLabel}>
                    {isEs ? "PASO 3 DE 3 • PRÁCTICA ORAL" : "STEP 3 OF 3 • SPOKEN PRACTICE"}
                  </Text>
                  <Text style={styles.cardTitle}>
                    {isEs ? "Di tu presentación en voz alta" : "Speak your introduction"}
                  </Text>
                  <Text style={styles.syntaxPrompt}>“Hi, I&apos;m Carlos. Nice to meet you!”</Text>

                  <View style={styles.recorderContainer}>
                    <SpokenEvidenceRecorder onRecordingComplete={() => setSpokenRecorded(true)} />
                  </View>

                  <View style={styles.cardNavRow}>
                    <TouchableOpacity
                      style={styles.prevBtn}
                      onPress={() => setCurrentCardIndex(1)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.prevBtnText}>{isEs ? "← Atrás" : "← Back"}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.nextBtn,
                        (!spokenRecorded || completed) && styles.buttonDisabled,
                      ]}
                      onPress={handleMarkComplete}
                      disabled={!spokenRecorded || completed}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          styles.nextBtnText,
                          (!spokenRecorded || completed) && styles.buttonDisabledText,
                        ]}
                      >
                        {completed
                          ? isEs
                            ? "Guardado localmente ✓"
                            : "Saved Locally ✓"
                          : isEs
                          ? "Guardar vista previa →"
                          : "Save Preview Take →"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Card 2: 2-minute Speaking Check with Coach */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {isEs ? "Chequeo oral de 2 min con Coach" : "2-minute Speaking Check with Coach"}
          </Text>
          <Text style={styles.sectionSubtitle}>
            {isEs
              ? "Practica pronunciación y frases de saludo"
              : "Practice pronunciation & greeting phrases"}
          </Text>

          <View style={styles.waveformStrip} accessibilityElementsHidden>
            {WAVE_BARS.map((height, idx) => (
              <View key={idx} style={[styles.waveDotBar, { height }]} />
            ))}
          </View>

          <TouchableOpacity
            style={styles.outlineAccentButton}
            onPress={() => router.push("/(student)/coach")}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={isEs ? "Toca para hablar en Coach" : "Tap to speak in Coach"}
          >
            <Text style={styles.outlineAccentButtonText}>
              {isEs ? "🎙 Toca para hablar" : "🎙 Tap to speak"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Card 3: Learner Pulse */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {isEs ? "Pulso del Aprendiz" : "Learner Pulse"}
          </Text>
          <Text style={styles.pulseLine}>
            {isEs
              ? "↗ Tu confianza al hablar sigue creciendo · ¡Sigue así!"
              : "↗ Speaking confidence growing · Keep it up!"}
          </Text>

          {showInsights && (
            <View style={styles.insightsPanel}>
              <Text style={styles.insightsText}>
                {isEs
                  ? "Vista previa local: completa la práctica guiada de hoy y realiza el chequeo de Coach para preparar tus próximos pasos de A1."
                  : "Local preview summary: finish today’s guided greeting and try the Coach check to prepare your next A1 practice focus."}
              </Text>
              <Text style={styles.insightsDisclaimer}>
                {isEs
                  ? "Conéctate en la web para ver historial sincronizado del Modelo del Aprendiz."
                  : "Sign in on Lurexa web to view synced Learner Model evidence across devices."}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.pulseLink}
            onPress={() => setShowInsights((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={isEs ? "Ver resumen semanal" : "View weekly insights"}
          >
            <Text style={styles.pulseLinkText}>
              {showInsights
                ? isEs
                  ? "Ocultar resumen ↑"
                  : "Hide weekly insights ↑"
                : isEs
                ? "Ver resumen semanal →"
                : "View weekly insights →"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaContainer>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  container: { flex: 1, backgroundColor: colors.canvas },
  contentContainer: { padding: 20, paddingBottom: 28, gap: 16 },
  topHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
    gap: 12,
  },
  brandGroup: { flexDirection: "row", alignItems: "center", gap: 12, flexShrink: 1 },
  productGlyph: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.primary,
    borderRightWidth: 10,
    borderRightColor: colors.accent,
  },
  brandTitle: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 },
  onlineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  statusLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  localeToggle: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 9999,
    padding: 3,
    minHeight: 44,
  },
  localeOption: {
    minWidth: 38,
    minHeight: 36,
    borderRadius: 9999,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  localeOptionActive: {
    backgroundColor: colors.surfaceElevated,
  },
  localeOptionText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: "700",
  },
  localeOptionTextActive: {
    color: colors.ink,
    fontWeight: "900",
  },
  localeDivider: { color: colors.border, fontSize: 12, paddingHorizontal: 1 },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(124, 77, 255, 0.45)",
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  heroTextBlock: { flex: 1 },
  heroTitle: { color: colors.ink, fontSize: 21, fontWeight: "800", lineHeight: 26 },
  heroMeta: { color: colors.textSecondary, fontSize: 13, fontWeight: "600", marginTop: 4 },
  milestoneBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(124, 77, 255, 0.16)",
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  milestoneGlyph: { fontSize: 20 },
  progressLabel: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "700",
    marginTop: 18,
    marginBottom: 8,
  },
  progressTrack: {
    height: 9,
    borderRadius: 9999,
    backgroundColor: colors.surfaceElevated,
    overflow: "hidden",
    marginBottom: 18,
  },
  progressFill: {
    height: "100%",
    borderRadius: 9999,
    backgroundColor: colors.accent,
  },
  primaryCta: {
    backgroundColor: colors.primary,
    minHeight: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryCtaText: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  inlineLesson: { marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.border },
  segmentedProgressRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  segmentBar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.surfaceElevated },
  segmentBarActive: { backgroundColor: colors.accent },
  stepBox: { gap: 4 },
  cardLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: colors.textMuted,
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  cardTitle: { fontSize: 17, fontWeight: "800", color: colors.ink, marginBottom: 6 },
  cardBody: { fontSize: 14, color: colors.textSecondary, lineHeight: 20, marginBottom: 12 },
  exampleBox: {
    backgroundColor: "rgba(124, 77, 255, 0.14)",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(124, 77, 255, 0.35)",
    marginBottom: 14,
  },
  exampleTitle: {
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    marginBottom: 4,
  },
  examplePhrase: { color: colors.ink, fontSize: 16, fontWeight: "800", marginBottom: 4 },
  examplePhonetics: { color: colors.accent, fontSize: 12, fontStyle: "italic" },
  syntaxPrompt: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.ink,
    backgroundColor: colors.infoSurface,
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  optionsContainer: { gap: 10, marginBottom: 14 },
  optionBtn: {
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    justifyContent: "center",
  },
  optionBtnSelected: { borderColor: colors.accent, backgroundColor: colors.infoSurface },
  optionBtnText: { color: colors.textSecondary, fontSize: 15, fontWeight: "600" },
  optionBtnTextSelected: { color: colors.accent, fontWeight: "800" },
  actionButton: {
    backgroundColor: colors.primary,
    minHeight: 48,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  actionButtonText: { color: colors.ink, fontSize: 15, fontWeight: "800" },
  cardNavRow: { flexDirection: "row", gap: 10 },
  prevBtn: {
    flex: 1,
    backgroundColor: colors.surfaceElevated,
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
  },
  prevBtnText: { color: colors.textSecondary, fontWeight: "700", fontSize: 14 },
  nextBtn: {
    flex: 2,
    backgroundColor: colors.primary,
    minHeight: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  nextBtnText: { color: colors.ink, fontWeight: "800", fontSize: 14 },
  buttonDisabled: {
    backgroundColor: colors.surfaceElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonDisabledText: { color: colors.textMuted },
  recorderContainer: { marginVertical: 10 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: "800", lineHeight: 24 },
  sectionSubtitle: { color: colors.textSecondary, fontSize: 13, marginTop: 4 },
  waveformStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 44,
    marginVertical: 18,
    paddingHorizontal: 4,
  },
  waveDotBar: {
    width: 3,
    borderRadius: 9999,
    backgroundColor: colors.accent,
  },
  outlineAccentButton: {
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.accent,
    backgroundColor: "rgba(34, 211, 238, 0.08)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  outlineAccentButtonText: { color: colors.accent, fontSize: 15, fontWeight: "800" },
  pulseLine: { color: colors.textSecondary, fontSize: 13, marginTop: 8, lineHeight: 19 },
  insightsPanel: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  insightsText: { color: colors.ink, fontSize: 12, lineHeight: 18 },
  insightsDisclaimer: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  pulseLink: { marginTop: 10, minHeight: 36, justifyContent: "center" },
  pulseLinkText: { color: colors.accent, fontSize: 14, fontWeight: "700" },
});
