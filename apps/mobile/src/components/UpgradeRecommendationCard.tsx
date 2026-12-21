import React from "react";
import { StyleSheet, Text, View, TouchableOpacity } from "react-native";
import type { SubscriptionTier } from "@lurexa/types";
import { nativeColors } from "@lurexa/tokens/native";

const colors = nativeColors.dark;

export interface UpgradeRecommendationCardProps {
  currentTier?: SubscriptionTier;
  targetTier?: SubscriptionTier;
  reason?: string;
  onUpgradePress?: (tier: SubscriptionTier) => void;
}

export const UpgradeRecommendationCard: React.FC<UpgradeRecommendationCardProps> = ({
  currentTier = "BASIC",
  targetTier = "ULTRA",
  reason = "Unlock real-time Universal Learner Model sync across Learn, Coach, and Teach with unlimited offline downloads.",
  onUpgradePress,
}) => {
  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>RECOMMENDED TIER: {targetTier}</Text>
        </View>
        <Text style={styles.currentTierText}>Current: {currentTier}</Text>
      </View>

      <Text style={styles.title}>Universal Learner Model</Text>
      <Text style={styles.reasonText}>{reason}</Text>

      <View style={styles.benefitsList}>
        <Text style={styles.benefitItem}>✓ Cross-Product Error Sync (Coach → Learn)</Text>
        <Text style={styles.benefitItem}>✓ Unlimited Offline Module Downloads</Text>
        <Text style={styles.benefitItem}>✓ 300+ Monthly Voice Minutes &amp; Fast Turns</Text>
      </View>

      <TouchableOpacity
        style={styles.upgradeButton}
        onPress={() => onUpgradePress && onUpgradePress(targetTier)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={`Upgrade to ${targetTier} plan`}
      >
        <Text style={styles.upgradeButtonText}>Upgrade to {targetTier} Plan →</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.info,
    marginVertical: 12,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  badge: {
    backgroundColor: colors.infoSurface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.info,
  },
  badgeText: {
    color: colors.info,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  currentTierText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: "600",
  },
  title: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 6,
  },
  reasonText: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  benefitsList: {
    gap: 4,
    marginBottom: 16,
    paddingLeft: 4,
  },
  benefitItem: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "600",
  },
  upgradeButton: {
    backgroundColor: colors.info,
    minHeight: 48,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  upgradeButtonText: {
    color: colors.ctaInkOnAccent,
    fontSize: 14,
    fontWeight: "900",
  },
});
