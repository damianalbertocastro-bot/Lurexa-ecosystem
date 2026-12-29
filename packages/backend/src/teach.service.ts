import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import { TEACH_MVP_COURSES, TEACH_MVP_CREDENTIALS } from "./teach-catalog";
import type {
  EducatorProfile,
  TeachAssessmentDomain,
  TeachAssessmentRequest,
  TeachAssessmentResult,
  TeachCommunityPost,
  TeachCommunityReply,
  TeachCourse,
  TeachCredentialAward,
  TeachCredentialDefinition,
  TeachEnrollment,
  TeachEvidenceSubmission,
  TeachRecommendation,
} from "@lurexa/types";

const now = () => new Date().toISOString();

export const TeachService = {
  async getEducatorProfile(userId: string): Promise<EducatorProfile | null> {
    try {
      const snap = await getDoc(doc(db, "educatorProfiles", userId));
      return snap.exists() ? ({ ...snap.data(), userId: snap.id } as EducatorProfile) : null;
    } catch {
      return null;
    }
  },
  async upsertEducatorProfile(profile: EducatorProfile): Promise<void> {
    const patch: Record<string, unknown> = {
      userId: profile.userId,
      displayName: profile.displayName,
      interests: Array.isArray(profile.interests) ? profile.interests.slice(0, 30) : [],
      goals: Array.isArray(profile.goals) ? profile.goals.slice(0, 20) : [],
      competencies: Array.isArray(profile.competencies) ? profile.competencies.slice(0, 50) : [],
      updatedAt: now(),
    };
    if (profile.headline !== undefined) patch.headline = profile.headline;
    if (profile.targetCefrLevel !== undefined) patch.targetCefrLevel = profile.targetCefrLevel;
    if (typeof profile.teachingExperienceYears === "number" && Number.isFinite(profile.teachingExperienceYears)) {
      patch.teachingExperienceYears = Math.trunc(profile.teachingExperienceYears);
    }
    await setDoc(doc(db, "educatorProfiles", profile.userId), patch, { merge: true });
  },
  async listPublishedCourses(): Promise<TeachCourse[]> {
    try {
      const snap = await getDocs(query(collection(db, "teachCourses"), where("published", "==", true)));
      if (!snap.empty) return snap.docs.map((item) => ({ id: item.id, ...item.data() } as TeachCourse));
    } catch {
      // The code-first MVP catalog remains the deliberate offline/bootstrap fallback.
    }
    return TEACH_MVP_COURSES;
  },
  async getCourse(courseId: string): Promise<TeachCourse | null> {
    try {
      const snap = await getDoc(doc(db, "teachCourses", courseId));
      if (snap.exists()) return { id: snap.id, ...snap.data() } as TeachCourse;
    } catch {
      // Fall back to the bundled MVP catalog when Firestore is unavailable or unseeded.
    }
    return TEACH_MVP_COURSES.find((course) => course.id === courseId) ?? null;
  },
  async listEnrollments(userId: string): Promise<TeachEnrollment[]> {
    try {
      const snap = await getDocs(query(collection(db, "teachEnrollments"), where("userId", "==", userId)));
      return snap.docs.map((item) => ({ id: item.id, ...item.data() } as TeachEnrollment));
    } catch {
      return [];
    }
  },
  async enroll(userId: string, courseId: string): Promise<TeachEnrollment> {
    const deterministicId = `${userId}_${courseId}`;
    const deterministicRef = doc(db, "teachEnrollments", deterministicId);
    const existingSnap = await getDoc(deterministicRef);
    if (existingSnap.exists()) {
      return { id: existingSnap.id, ...existingSnap.data() } as TeachEnrollment;
    }
    const existing = await getDocs(
      query(collection(db, "teachEnrollments"), where("userId", "==", userId), where("courseId", "==", courseId)),
    );
    if (!existing.empty) return { id: existing.docs[0]!.id, ...existing.docs[0]!.data() } as TeachEnrollment;
    const timestamp = now();
    const payload = {
      id: deterministicId,
      userId,
      courseId,
      status: "active" as const,
      completedModuleIds: [],
      progressPercent: 0,
      enrolledAt: timestamp,
      updatedAt: timestamp,
    };
    await setDoc(deterministicRef, payload, { merge: true });
    return payload;
  },
  /** @deprecated Direct browser enrollment progress writes are disabled. Use /api/teach/course-progress. */
  async updateEnrollmentProgress(enrollmentId: string, completedModuleIds: string[], totalModules: number): Promise<void> {
    void enrollmentId;
    void completedModuleIds;
    void totalModules;
    throw new Error("Direct browser enrollment progress writes are disabled. Use /api/teach/course-progress.");
  },
  async listCommunityPosts(circleId?: string): Promise<TeachCommunityPost[]> {
    const base = collection(db, "teachCommunityPosts");
    const snap = await getDocs(circleId ? query(base, where("circleId", "==", circleId), orderBy("createdAt", "desc")) : query(base, orderBy("createdAt", "desc")));
    const posts = snap.docs.map((item) => ({ id: item.id, ...item.data() } as TeachCommunityPost));
    return Promise.all(
      posts.map(async (post) => {
        try {
          const repliesSnap = await getDocs(
            query(collection(db, "teachCommunityPosts", post.id, "replies"), orderBy("createdAt", "asc")),
          );
          const subReplies = repliesSnap.docs.map((replyDoc) => ({
            id: replyDoc.id,
            ...replyDoc.data(),
          } as TeachCommunityReply));
          if (subReplies.length === 0) return post;
          const legacyReplies = Array.isArray(post.replies) ? post.replies : [];
          const seen = new Set(subReplies.map((r) => r.id));
          const merged = [...legacyReplies.filter((r) => !seen.has(r.id)), ...subReplies];
          return { ...post, replies: merged };
        } catch {
          return post;
        }
      }),
    );
  },
  async createCommunityPost(input: Omit<TeachCommunityPost, "id" | "createdAt" | "updatedAt">): Promise<TeachCommunityPost> {
    const timestamp = now();
    const payload: Omit<TeachCommunityPost, "id"> = {
      userId: input.userId,
      authorName: input.authorName,
      title: input.title,
      body: input.body,
      tags: input.tags,
      ...(input.circleId !== undefined ? { circleId: input.circleId } : {}),
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    const ref = await addDoc(collection(db, "teachCommunityPosts"), payload);
    return { id: ref.id, ...payload };
  },
  async addCommunityReply(
    postId: string,
    input: Omit<TeachCommunityReply, "id" | "createdAt">,
  ): Promise<TeachCommunityReply> {
    const timestamp = now();
    const replyId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `reply_${crypto.randomUUID()}`
        : `reply_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const reply: TeachCommunityReply = {
      id: replyId,
      userId: input.userId,
      authorName: input.authorName,
      glow: input.glow,
      grow: input.grow,
      nextMove: input.nextMove,
      createdAt: timestamp,
    };
    await setDoc(doc(db, "teachCommunityPosts", postId, "replies", replyId), reply);
    return reply;
  },
  async listEvidence(userId: string): Promise<TeachEvidenceSubmission[]> {
    try {
      const snap = await getDocs(query(collection(db, "teachEvidence"), where("userId", "==", userId), orderBy("createdAt", "desc")));
      return snap.docs.map((item) => ({ id: item.id, ...item.data() } as TeachEvidenceSubmission));
    } catch {
      return [];
    }
  },
  async submitEvidence(input: Omit<TeachEvidenceSubmission, "id" | "createdAt" | "updatedAt" | "reviewedAt" | "reviewerId" | "verifiedAt" | "reviewerNote">): Promise<TeachEvidenceSubmission> {
    const timestamp = now();
    const payload = { ...input, createdAt: timestamp, updatedAt: timestamp };
    const ref = await addDoc(collection(db, "teachEvidence"), payload);
    return { id: ref.id, ...payload };
  },
  async requestAssessment(userId: string, domains: TeachAssessmentDomain[], requestedCompetencyIds: string[], educatorNote?: string): Promise<TeachAssessmentRequest> {
    const timestamp = now();
    const payload = { userId, domains, requestedCompetencyIds, status: "requested" as const, ...(educatorNote?.trim() ? { educatorNote: educatorNote.trim() } : {}), requestedAt: timestamp, updatedAt: timestamp };
    const ref = await addDoc(collection(db, "teachAssessments"), payload);
    return { id: ref.id, ...payload };
  },
  async listAssessments(userId: string): Promise<TeachAssessmentRequest[]> {
    try {
      const snap = await getDocs(query(collection(db, "teachAssessments"), where("userId", "==", userId), orderBy("requestedAt", "desc")));
      return snap.docs.map((item) => ({ id: item.id, ...item.data() } as TeachAssessmentRequest));
    } catch {
      return [];
    }
  },
  async listAssessmentResults(userId: string): Promise<TeachAssessmentResult[]> {
    try {
      const snap = await getDocs(query(collection(db, "teachAssessmentResults"), where("userId", "==", userId)));
      return snap.docs
        .map((item) => ({ id: item.id, ...item.data() } as TeachAssessmentResult))
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
    } catch {
      return [];
    }
  },
  async listCredentialDefinitions(): Promise<TeachCredentialDefinition[]> {
    try {
      const snap = await getDocs(query(collection(db, "teachCredentialDefinitions"), where("active", "==", true)));
      if (!snap.empty) return snap.docs.map((item) => ({ id: item.id, ...item.data() } as TeachCredentialDefinition));
    } catch {
      // Keep credential discovery usable before the trusted catalog is seeded in Firestore.
    }
    return TEACH_MVP_CREDENTIALS;
  },
  async listCredentialAwards(userId: string): Promise<TeachCredentialAward[]> {
    try {
      const snap = await getDocs(query(collection(db, "teachCredentialAwards"), where("userId", "==", userId)));
      return snap.docs.map((item) => ({ id: item.id, ...item.data() } as TeachCredentialAward));
    } catch {
      return [];
    }
  },
  async listRecommendations(userId: string): Promise<TeachRecommendation[]> {
    try {
      const snap = await getDocs(query(collection(db, "teachRecommendations"), where("userId", "==", userId), where("status", "==", "active"), orderBy("createdAt", "desc")));
      return snap.docs.map((item) => ({ id: item.id, ...item.data() } as TeachRecommendation));
    } catch {
      return [];
    }
  },
  async updateRecommendationStatus(id: string, status: TeachRecommendation["status"]): Promise<void> {
    await updateDoc(doc(db, "teachRecommendations", id), { status });
  },
};
