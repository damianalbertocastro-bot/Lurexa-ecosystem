import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SpokenEvidenceRecorder } from "../../src/components/SpokenEvidenceRecorder";

export default function NativePlacementScreen() {
  const [currentStep, setCurrentStep] = useState<1 | 2>(1);
  const [selectedSyntaxOption, setSelectedSyntaxOption] = useState<string | null>(null);

  return (
    <ScrollView style={styles.container}>
      <View style={styles.productBar}>
        <View style={styles.productGlyph} />
        <View>
          <Text style={styles.productMaster}>Lurexa</Text>
          <Text style={styles.productName}>Diagnostic</Text>
        </View>
      </View>

      <View accessibilityRole="alert" style={styles.warning}>
        <Text style={styles.warningTitle}>Placement results are unavailable</Text>
        <Text style={styles.warningBody}>
          This diagnostic is a UI prototype. It cannot currently record or evaluate spoken responses.
          No CEFR level will be assigned from this screen. Complete placement testing will be available
          when the validated assessment and scoring service is connected.
        </Text>
      </View>

      <View style={styles.header}>
        <Text style={styles.badgeText}>Multi-Modal Placement · Preview</Text>
        <Text style={styles.title}>CEFR English Diagnostic</Text>
        <Text style={styles.subtitle}>Step {currentStep} of 2 · Results unavailable</Text>
      </View>

      {currentStep === 1 ? (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>WRITTEN SYNTAX QUESTION</Text>
          <Text style={styles.questionText}>Choose the correct phrase to complete the sentence:</Text>
          <Text style={styles.promptSentence}>“Every morning, Maria _______ coffee before work.”</Text>
          <View style={styles.optionsList}>
            {[
              { id: "opt1", text: "drink" },
              { id: "opt2", text: "drinks" },
              { id: "opt3", text: "is drink" },
            ].map((option) => (
              <TouchableOpacity
                key={option.id}
                style={[styles.optionButton, selectedSyntaxOption === option.id && styles.optionButtonSelected]}
                onPress={() => setSelectedSyntaxOption(option.id)}
              >
                <Text style={[styles.optionText, selectedSyntaxOption === option.id && styles.optionTextSelected]}>
                  {option.text}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[styles.nextButton, !selectedSyntaxOption && styles.buttonDisabled]}
            disabled={!selectedSyntaxOption}
            onPress={() => setCurrentStep(2)}
          >
            <Text style={styles.nextButtonText}>Continue to Spoken Prompt →</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardLabel}>SPOKEN PHONEMIC PROMPT</Text>
          <Text style={styles.questionText}>Read this sentence out loud clearly:</Text>
          <Text style={styles.phraseText}>“These students speak English with great confidence.”</Text>
          <Text style={styles.phoneticGuide}>Targeting /s/ coda retention &amp; consonant cluster onset</Text>
          <View style={styles.recorderContainer}>
            <SpokenEvidenceRecorder disabled />
          </View>
          <Text style={styles.unavailableText}>
            The spoken assessment cannot be completed yet. Your syntax response is not a CEFR placement result.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b101e", padding: 20 },
  productBar: { marginTop: 34, marginBottom: 16, flexDirection: "row", alignItems: "center", gap: 10 },
  productGlyph: { width: 34, height: 34, borderRadius: 11, backgroundColor: "#6366f1", borderRightWidth: 10, borderRightColor: "#06b6d4" },
  productMaster: { color: "#ffffff", fontSize: 17, lineHeight: 17, fontWeight: "900", letterSpacing: -0.7 },
  productName: { color: "#38bdf8", fontSize: 10, fontWeight: "900", textTransform: "uppercase", letterSpacing: 1.5, marginTop: 3 },
  warning: { backgroundColor: "#422006", borderColor: "#d97706", borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 16 },
  warningTitle: { color: "#fef3c7", fontWeight: "700" },
  warningBody: { color: "#fde68a", fontSize: 12, marginTop: 4, lineHeight: 18 },
  header: { marginBottom: 20, marginTop: 8 },
  badgeText: { color: "#38bdf8", fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.1, marginBottom: 6 },
  title: { fontSize: 24, fontWeight: "bold", color: "#ffffff" },
  subtitle: { fontSize: 14, color: "#94a3b8", marginTop: 3 },
  card: { backgroundColor: "#131b2e", borderRadius: 20, padding: 20, borderWidth: 1, borderColor: "#1e293b", marginBottom: 20 },
  cardLabel: { fontSize: 10, fontWeight: "900", color: "#64748b", letterSpacing: 1.5, marginBottom: 8 },
  questionText: { fontSize: 14, color: "#cbd5e1", marginBottom: 8 },
  promptSentence: { fontSize: 17, fontWeight: "700", color: "#f8fafc", marginBottom: 16, backgroundColor: "rgba(99, 102, 241, 0.1)", padding: 12, borderRadius: 12 },
  phraseText: { fontSize: 17, fontWeight: "800", color: "#f8fafc", marginBottom: 6 },
  phoneticGuide: { fontSize: 12, color: "#a5b4fc", fontStyle: "italic", marginBottom: 14 },
  optionsList: { gap: 10, marginBottom: 20 },
  optionButton: { backgroundColor: "#0b101e", borderWidth: 1, borderColor: "#1e293b", padding: 14, borderRadius: 14 },
  optionButtonSelected: { borderColor: "#38bdf8", backgroundColor: "rgba(56, 189, 248, 0.15)" },
  optionText: { color: "#f8fafc", fontSize: 15, fontWeight: "600" },
  optionTextSelected: { color: "#38bdf8", fontWeight: "800" },
  recorderContainer: { marginVertical: 14 },
  nextButton: { backgroundColor: "#6366f1", paddingVertical: 15, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  buttonDisabled: { opacity: 0.4 },
  nextButtonText: { color: "#ffffff", fontSize: 15, fontWeight: "bold" },
  unavailableText: { color: "#fde68a", fontSize: 12, lineHeight: 18, marginTop: 10 },
});
