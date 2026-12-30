import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SpokenEvidenceRecorder } from "../../src/components/SpokenEvidenceRecorder";

export default function NativeCoachScreen() {
  return (
    <ScrollView style={styles.container}>
      <View style={styles.productBar}>
        <View style={styles.productGlyph} />
        <View>
          <Text style={styles.productMaster}>Lurexa</Text>
          <Text style={styles.productName}>Coach</Text>
        </View>
      </View>

      <View accessibilityRole="alert" style={styles.warning}>
        <Text style={styles.warningTitle}>Native Coach evaluation is not connected</Text>
        <Text style={styles.warningBody}>
          This screen is a UI prototype. It cannot currently capture real speech, evaluate pronunciation,
          or persist practice progress. Sample scores and phonemic feedback are not available and must not
          be used to assess a learner.
        </Text>
      </View>

      <View style={styles.header}>
        <Text style={styles.badgeText}>Voice • Caribbean L1 Transfer</Text>
        <Text style={styles.title}>Spoken Fluency &amp; Phonetics</Text>
        <Text style={styles.subtitle}>Practice preview · evaluation unavailable</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>PRACTICE PHRASE</Text>
        <Text style={styles.phraseText}>
          “These students speak English with great confidence.”
        </Text>
        <Text style={styles.phoneticGuide}>
          [ðiːz ˈstjuːdnts spiːk ˈɪŋɡlɪʃ wɪð ɡreɪt ˈkɑːnfɪdəns]
        </Text>
      </View>

      <SpokenEvidenceRecorder disabled />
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
  header: { marginBottom: 16, marginTop: 8 },
  badgeText: { color: "#38bdf8", fontSize: 11, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1.1, marginBottom: 6 },
  title: { fontSize: 24, fontWeight: "bold", color: "#ffffff" },
  subtitle: { fontSize: 14, color: "#94a3b8", marginTop: 3 },
  card: { backgroundColor: "#131b2e", borderRadius: 20, padding: 20, borderWidth: 1, borderColor: "#1e293b", marginBottom: 16 },
  cardLabel: { fontSize: 10, fontWeight: "900", color: "#64748b", letterSpacing: 1.5, marginBottom: 8 },
  phraseText: { fontSize: 18, fontWeight: "800", color: "#f8fafc", lineHeight: 26 },
  phoneticGuide: { fontSize: 12, color: "#a5b4fc", marginTop: 8, fontStyle: "italic" },
});
