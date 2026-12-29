import { doc, getDoc, setDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { db, auth } from "./firebase";
import type { UserProfileDetails } from "@lurexa/types";

const getStorageKey = (userId: string) => `lurexa_user_profile_${userId}`;

export const UserService = {
  /**
   * Retrieves user profile details from Firestore with localStorage fallback caching.
   */
  async getUserProfile(userId: string): Promise<UserProfileDetails | null> {
    if (!userId) return null;

    // 1. Try fetching from Firestore
    try {
      const userDoc = await getDoc(doc(db, "users", userId));
      if (userDoc.exists()) {
        const data = userDoc.data();
        const profile: UserProfileDetails = {
          id: userId,
          email: data.email || auth.currentUser?.email || "",
          displayName: data.displayName || auth.currentUser?.displayName || "Learner",
          firstName: data.firstName || undefined,
          lastName: data.lastName || undefined,
          phone: data.phone || undefined,
          avatarUrl: data.avatarUrl || auth.currentUser?.photoURL || undefined,
          targetCefrLevel: data.targetCefrLevel || undefined,
          primaryGoal: data.primaryGoal || undefined,
          preferredAccent: data.preferredAccent || undefined,
          interests: Array.isArray(data.interests) ? data.interests : undefined,
          nativeLanguage: data.nativeLanguage || undefined,
          dailyTargetMinutes: typeof data.dailyTargetMinutes === "number" ? data.dailyTargetMinutes : undefined,
          role: data.role || undefined,
          subscriptionTier: data.subscriptionTier || undefined,
          organizationId: data.organizationId || undefined,
          status: data.status || undefined,
          unlockedModules: Array.isArray(data.unlockedModules) ? data.unlockedModules : undefined,
          trialUsageLimits: data.trialUsageLimits || undefined,
          createdAt: data.createdAt || new Date().toISOString(),
          updatedAt: data.updatedAt || new Date().toISOString(),
        };

        // Cache locally for offline resilience
        if (typeof window !== "undefined") {
          try {
            window.localStorage.setItem(getStorageKey(userId), JSON.stringify(profile));
          } catch {
            // safe ignore storage quota errors
          }
        }

        return profile;
      }
    } catch {
      // safe fallback to cache
    }

    // 2. Fallback to localStorage cache
    if (typeof window !== "undefined") {
      try {
        const cached = window.localStorage.getItem(getStorageKey(userId));
        if (cached) {
          return JSON.parse(cached) as UserProfileDetails;
        }

        // Generic fallback cache from onboarding/signup
        const generalSignupProfile = window.localStorage.getItem("lurexa_user_profile");
        if (generalSignupProfile) {
          const parsed = JSON.parse(generalSignupProfile) as { firstName?: string; lastName?: string; phone?: string };
          const fallbackProfile: UserProfileDetails = {
            id: userId,
            email: auth.currentUser?.email || "",
            displayName: [parsed.firstName, parsed.lastName].filter(Boolean).join(" ") || auth.currentUser?.displayName || "Learner",
            firstName: parsed.firstName,
            lastName: parsed.lastName,
            phone: parsed.phone,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          return fallbackProfile;
        }
      } catch {
        // safe ignore
      }
    }

    // 3. Fallback from current auth user
    if (auth.currentUser && auth.currentUser.uid === userId) {
      return {
        id: userId,
        email: auth.currentUser.email || "",
        displayName: auth.currentUser.displayName || "Learner",
        avatarUrl: auth.currentUser.photoURL || undefined,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    return null;
  },

  /**
   * Updates user profile in Firestore, syncs Firebase Auth displayName, and updates localStorage cache.
   */
  async updateUserProfile(userId: string, updates: Partial<UserProfileDetails>): Promise<UserProfileDetails> {
    if (!userId) throw new Error("User ID is required to update profile.");

    const existing = await this.getUserProfile(userId);
    const now = new Date().toISOString();

    // Only merge non-privileged mutable fields locally so unpersisted privilege overrides never leak into cache
    const cleanInterests = Array.isArray(updates.interests)
      ? updates.interests
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 64))
          .slice(0, 30)
      : undefined;
    const isHttpsUrl = (val: unknown): val is string =>
      typeof val === "string" && val.startsWith("https://") && val.length <= 2048;
    const safeString = (val: unknown): string | undefined =>
      typeof val === "string" ? val : undefined;

    const merged: UserProfileDetails = {
      id: userId,
      email: existing?.email || auth.currentUser?.email || "",
      displayName: updates.displayName || existing?.displayName || [updates.firstName, updates.lastName].filter(Boolean).join(" ") || "Learner",
      firstName: updates.firstName !== undefined ? updates.firstName : existing?.firstName,
      lastName: updates.lastName !== undefined ? updates.lastName : existing?.lastName,
      phone: updates.phone !== undefined ? updates.phone : existing?.phone,
      avatarUrl:
        updates.avatarUrl === ""
          ? undefined
          : updates.avatarUrl !== undefined
            ? (isHttpsUrl(updates.avatarUrl) ? updates.avatarUrl : existing?.avatarUrl)
            : existing?.avatarUrl,
      headline: updates.headline !== undefined ? updates.headline : existing?.headline,
      targetCefrLevel: updates.targetCefrLevel !== undefined ? updates.targetCefrLevel : existing?.targetCefrLevel,
      primaryGoal: updates.primaryGoal !== undefined ? updates.primaryGoal : existing?.primaryGoal,
      preferredAccent: updates.preferredAccent !== undefined ? updates.preferredAccent : existing?.preferredAccent,
      interests: cleanInterests !== undefined ? cleanInterests : existing?.interests,
      nativeLanguage: updates.nativeLanguage !== undefined ? updates.nativeLanguage : existing?.nativeLanguage,
      preferredLocale: updates.preferredLocale !== undefined ? updates.preferredLocale : existing?.preferredLocale,
      dailyTargetMinutes: updates.dailyTargetMinutes !== undefined ? updates.dailyTargetMinutes : existing?.dailyTargetMinutes,
      role: existing?.role,
      subscriptionTier: existing?.subscriptionTier,
      organizationId: existing?.organizationId,
      status: existing?.status,
      unlockedModules: existing?.unlockedModules,
      trialUsageLimits: existing?.trialUsageLimits,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    // 1. Sync with Firebase Auth if currentUser displayName changed
    if (auth.currentUser && updates.displayName && auth.currentUser.displayName !== updates.displayName) {
      try {
        await updateProfile(auth.currentUser, { displayName: updates.displayName });
      } catch {
        // non-blocking
      }
    }

    // 2. Persist only explicitly defined, non-privileged mutable fields to Firestore
    const firestorePatch: Record<string, unknown> = { updatedAt: now };

    const patchCandidates: Record<string, unknown> = {
      displayName: updates.displayName !== undefined ? safeString(updates.displayName) : undefined,
      firstName: updates.firstName !== undefined ? safeString(updates.firstName) : undefined,
      lastName: updates.lastName !== undefined ? safeString(updates.lastName) : undefined,
      phone: updates.phone !== undefined ? safeString(updates.phone) : undefined,
      avatarUrl:
        updates.avatarUrl === ""
          ? null
          : updates.avatarUrl !== undefined && isHttpsUrl(updates.avatarUrl)
            ? updates.avatarUrl
            : undefined,
      headline: updates.headline !== undefined ? safeString(updates.headline) : undefined,
      targetCefrLevel: updates.targetCefrLevel !== undefined ? safeString(updates.targetCefrLevel) : undefined,
      primaryGoal: updates.primaryGoal !== undefined ? safeString(updates.primaryGoal) : undefined,
      preferredAccent: updates.preferredAccent !== undefined ? safeString(updates.preferredAccent) : undefined,
      interests: cleanInterests,
      nativeLanguage: updates.nativeLanguage !== undefined ? safeString(updates.nativeLanguage) : undefined,
      preferredLocale: updates.preferredLocale !== undefined ? safeString(updates.preferredLocale) : undefined,
      dailyTargetMinutes:
        typeof updates.dailyTargetMinutes === "number" && Number.isFinite(updates.dailyTargetMinutes)
          ? updates.dailyTargetMinutes
          : undefined,
    };

    for (const [key, value] of Object.entries(patchCandidates)) {
      if (value !== undefined) {
        firestorePatch[key] = value;
      }
    }

    try {
      await setDoc(doc(db, "users", userId), firestorePatch, { merge: true });
    } catch (writeError) {
      console.warn("UserService.updateUserProfile Firestore write failed:", writeError);
      throw writeError;
    }

    // 3. Cache locally only after Firestore write succeeds
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(getStorageKey(userId), JSON.stringify(merged));
      } catch {
        // safe ignore
      }
    }

    return merged;
  },

  /**
   * Deterministically provisions a new Google user profile document in Firestore Core /users/{uid}
   * if one does not already exist. Preserves all existing progress and subscription tiers for returning users.
   */
  async ensureGoogleUserDocument(user: { uid: string; email?: string | null; displayName?: string | null; photoURL?: string | null }): Promise<{ isFirstTime: boolean; profile: UserProfileDetails }> {
    if (!user.uid) throw new Error("User UID is required to verify profile document.");

    const userRef = doc(db, "users", user.uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const existing = await this.getUserProfile(user.uid);
        return { isFirstTime: false, profile: existing! };
      }
    } catch {
      // Offline fallback: check local profile
      const localProfile = await this.getUserProfile(user.uid);
      if (localProfile && localProfile.subscriptionTier) {
        return { isFirstTime: false, profile: localProfile };
      }
    }

    // Provision new user with calibrated defaults per Lurexa Directive
    const names = (user.displayName || "").trim().split(" ");
    const firstName = names[0] || undefined;
    const lastName = names.slice(1).join(" ") || undefined;
    const now = new Date().toISOString();
    const safePhotoUrl =
      typeof user.photoURL === "string" && user.photoURL.startsWith("https://") && user.photoURL.length <= 2048
        ? user.photoURL
        : undefined;
    const safeEmail = typeof user.email === "string" && user.email.trim() ? user.email.trim() : undefined;

    const newProfile: UserProfileDetails = {
      id: user.uid,
      email: safeEmail ?? "",
      displayName: user.displayName || [firstName, lastName].filter(Boolean).join(" ") || "Learner",
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(safePhotoUrl ? { avatarUrl: safePhotoUrl } : {}),
      createdAt: now,
      updatedAt: now,
    };

    // Omit empty email field so Firestore rules never see an invalid "" email string
    const docPayload: Record<string, unknown> = {
      id: newProfile.id,
      displayName: newProfile.displayName,
      ...(safeEmail ? { email: safeEmail } : {}),
      ...(firstName ? { firstName } : {}),
      ...(lastName ? { lastName } : {}),
      ...(safePhotoUrl ? { avatarUrl: safePhotoUrl } : {}),
      createdAt: now,
      updatedAt: now,
    };

    try {
      await setDoc(userRef, docPayload);
    } catch (saveError) {
      console.warn("Non-fatal: offline unable to write Firestore document on first Google login", saveError);
    }

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(getStorageKey(user.uid), JSON.stringify(newProfile));
      } catch {
        // storage quota fallback
      }
    }

    return { isFirstTime: true, profile: newProfile };
  },
};

