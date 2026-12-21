import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { AIMessage } from "@lurexa/types";
import { nativeColors } from "@lurexa/tokens/native";
import { useMobileLocale } from "../../src/i18n/mobile-locale";

const colors = nativeColors.dark;
const SafeAreaContainer = SafeAreaView as unknown as React.ComponentType<Record<string, unknown>>;

const QUICK_CHIPS = [
  {
    labelEn: "Why add -s here?",
    labelEs: "¿Por qué añadir -s?",
    query: "Why do we add -s to the verb in third-person singular (e.g., 'she speaks')?",
  },
  {
    labelEn: "Pronounce this slowly",
    labelEs: "Pronuncia despacio",
    query: "Can you break down the pronunciation of 'These students speak English' slowly?",
  },
  {
    labelEn: "Dominican workplace example",
    labelEs: "Ejemplo laboral RD",
    query: "Give me an example of introducing myself in a bilingual workplace in Santo Domingo.",
  },
];

export default function NativeAITutorScreen() {
  const { locale } = useMobileLocale();
  const isEs = locale === "es";

  const [messages, setMessages] = useState<AIMessage[]>([
    {
      id: "m1",
      role: "assistant",
      content:
        "Hello! This offline study guide preview answers common A1 grammar, pronunciation, and Dominican Spanish L1 transfer questions.",
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState("");

  const handleSendText = (textToSend: string) => {
    const query = textToSend.trim();
    if (!query) return;

    const userMsg: AIMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: query,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    let reply = isEs
      ? "Buena pregunta. En esta vista previa sin conexión puedes explorar los botones rápidos para ver ejemplos de gramática y pronunciación A1."
      : "Great question! In this offline study guide preview, try the quick chips below for curated A1 grammar and pronunciation tips.";

    if (query.includes("Why do we add -s") || query.includes("-s")) {
      reply = isEs
        ? "En presente simple con he, she o it (3ra persona singular), añadimos '-s' o '-es' ('He speaks English'). En español dominicano la -s final suele suavizarse, así que articúlala con claridad en inglés."
        : "In English present simple, when the subject is he, she, or it (3rd person singular), we add '-s' or '-es' (e.g., 'He speaks English'). In Dominican Spanish, final -s is often softened or dropped in casual speech, so articulate the final /s/ clearly!";
    } else if (query.includes("pronunciation") || query.includes("slowly")) {
      reply = isEs
        ? "Desglose fonético lento:\n• 'These' [ðiːz] - vocal larga\n• 'students' [ˈstjuːdnts] - empieza directo en 's', sin 'e'\n• 'speak' [spiːk]\n• 'English' [ˈɪŋɡlɪʃ]"
        : "Here is the slow phonetic breakdown:\n• 'These' [ðiːz] - voiced 'th', long vowel\n• 'students' [ˈstjuːdnts] - start right on the 's', no prosthetic 'e'\n• 'speak' [spiːk]\n• 'English' [ˈɪŋɡlɪʃ]";
    } else if (query.includes("workplace") || query.includes("Dominican")) {
      reply = isEs
        ? "Ejemplo natural: 'Good morning! My name is Carlos. I am a software specialist from Santo Domingo, and I am excited to collaborate with our team in English.'"
        : "Here is a natural introduction: 'Good morning! My name is Carlos. I am a software specialist from Santo Domingo, and I am excited to collaborate with our team in English.'";
    }

    const assistantMsg: AIMessage = {
      id: `a_${Date.now()}`,
      role: "assistant",
      content: reply,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, assistantMsg]);
  };

  return (
    <SafeAreaContainer style={styles.safeArea} edges={["top"]}>
      <View style={styles.container}>
        <View style={styles.productBar}>
          <View style={styles.productGlyph} />
          <View>
            <Text style={styles.productMaster}>Lurexa</Text>
            <Text style={styles.productName}>Learn Tutor</Text>
          </View>
        </View>

        <View style={styles.previewBanner}>
          <Text style={styles.previewBannerText}>
            {isEs ? "Vista previa de guía sin conexión" : "Offline Study Guide Preview"}
          </Text>
        </View>

        <Text style={styles.eyebrow}>{isEs ? "COMPAÑERO DE ESTUDIO" : "STUDY COMPANION"}</Text>
        <Text style={styles.headerTitle}>
          {isEs ? "Guía contextual A1" : "Context-Aware Study Guide"}
        </Text>
        <Text style={styles.headerSubtitle}>
          {isEs
            ? "Notas rápidas de transferencia L1 y gramática"
            : "Dominican English L1 Transfer & Grammar Notes"}
        </Text>

        <View style={styles.chipsContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
            {QUICK_CHIPS.map((chip, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.chipButton}
                onPress={() => handleSendText(chip.query)}
                activeOpacity={0.8}
                accessibilityRole="button"
              >
                <Text style={styles.chipText}>{isEs ? chip.labelEs : chip.labelEn}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <FlatList
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <View
              style={[
                styles.bubble,
                item.role === "user" ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <Text style={item.role === "user" ? styles.userText : styles.assistantText}>
                {item.id === "m1"
                  ? isEs
                    ? "¡Hola! Esta vista previa de guía sin conexión responde preguntas frecuentes de gramática A1, pronunciación y transferencia L1 del español dominicano."
                    : "Hello! This offline study guide preview answers common A1 grammar, pronunciation, and Dominican Spanish L1 transfer questions."
                  : item.content}
              </Text>
            </View>
          )}
          contentContainerStyle={{ paddingVertical: 10 }}
        />

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder={
              isEs
                ? "Pregunta sobre esta lección..."
                : "Ask a question about this lesson..."
            }
            placeholderTextColor={colors.textMuted}
            value={input}
            onChangeText={setInput}
            accessibilityLabel={
              isEs ? "Pregunta a la guía de estudio de Lurexa" : "Ask the Lurexa study guide"
            }
          />
          <TouchableOpacity
            style={styles.sendButton}
            onPress={() => handleSendText(input)}
            accessibilityRole="button"
            accessibilityLabel={isEs ? "Enviar mensaje" : "Send message"}
          >
            <Text style={styles.sendText}>{isEs ? "Enviar" : "Send"}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaContainer>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  container: { flex: 1, backgroundColor: colors.canvas, padding: 16 },
  productBar: { marginBottom: 12, flexDirection: "row", alignItems: "center", gap: 10 },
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
    marginBottom: 10,
  },
  previewBannerText: { color: colors.info, fontSize: 11, fontWeight: "700" },
  eyebrow: { color: colors.accent, fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  headerTitle: { fontSize: 22, fontWeight: "900", color: colors.ink, marginTop: 4 },
  headerSubtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 2, marginBottom: 8 },
  chipsContainer: { marginBottom: 8 },
  chipsScroll: { gap: 8, paddingVertical: 4 },
  chipButton: {
    backgroundColor: colors.infoSurface,
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    justifyContent: "center",
  },
  chipText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "700",
  },
  bubble: { padding: 14, borderRadius: 18, marginBottom: 10, maxWidth: "84%" },
  userBubble: { backgroundColor: colors.primary, alignSelf: "flex-end" },
  assistantBubble: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignSelf: "flex-start",
  },
  userText: { color: colors.ink, fontSize: 14, lineHeight: 21 },
  assistantText: { color: colors.ink, fontSize: 14, lineHeight: 21 },
  inputRow: { flexDirection: "row", gap: 8, paddingTop: 8 },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    color: colors.ink,
  },
  sendButton: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    justifyContent: "center",
    paddingHorizontal: 20,
    minHeight: 50,
  },
  sendText: { color: colors.ink, fontWeight: "800", fontSize: 15 },
});