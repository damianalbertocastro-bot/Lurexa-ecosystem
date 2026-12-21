import React from "react";
import { StyleSheet, Text, View } from "react-native";
import type { PhonemicAlignmentSegment } from "@lurexa/types";
import { nativeColors } from "@lurexa/tokens/native";

const colors = nativeColors.dark;

export interface PhonemicWaveformProps {
  segments: PhonemicAlignmentSegment[];
}

export const PhonemicWaveform: React.FC<PhonemicWaveformProps> = ({ segments }) => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Phonemic Alignment &amp; Transfer Radar</Text>

      <View style={styles.segmentsRow}>
        {segments.map((seg, idx) => {
          const isHigh = seg.score >= 0.85;
          const isMed = seg.score >= 0.65 && seg.score < 0.85;

          const barColor = isHigh ? colors.success : isMed ? colors.warning : colors.destructive;
          const barHeight = Math.max(20, Math.round(seg.score * 55));

          return (
            <View key={idx} style={styles.segmentColumn}>
              <View style={[styles.bar, { height: barHeight, backgroundColor: barColor }]} />
              <Text style={styles.wordLabel}>{seg.word}</Text>
              <Text style={[styles.ipaLabel, { color: barColor }]}>
                {seg.observedIpa || seg.expectedIpa}
              </Text>
              {seg.isTransferPoint && (
                <View style={styles.transferBadge}>
                  <Text style={styles.transferBadgeText}>L1</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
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
    marginVertical: 8,
  },
  title: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 16,
  },
  segmentsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-around",
    height: 100,
    paddingBottom: 8,
  },
  segmentColumn: {
    alignItems: "center",
    gap: 4,
  },
  bar: {
    width: 24,
    borderRadius: 6,
  },
  wordLabel: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: "600",
  },
  ipaLabel: {
    fontSize: 10,
    fontWeight: "700",
    fontFamily: "monospace",
  },
  transferBadge: {
    backgroundColor: colors.warningSurface,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.4)",
  },
  transferBadgeText: {
    color: colors.warning,
    fontSize: 9,
    fontWeight: "800",
  },
});
