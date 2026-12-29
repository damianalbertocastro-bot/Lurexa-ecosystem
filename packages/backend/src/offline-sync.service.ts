import {
  localDb,
  type DeferredSpeakingReason,
  type DeferredSpeakingRetryItem,
  type LocalLearnerModelDelta,
  type OfflineEvidenceQueueItem,
} from "./offline-db";
import { AuthService } from "./auth.service";
import type { StudentProgress, Lesson } from "@lurexa/types";

const BACKGROUND_SYNC_TAG = "lurexa-offline-sync";
const MAX_SYNC_ATTEMPTS = 5;

function audioExtensionForBlob(blob: Blob): string {
  const mime = (blob.type || "").toLowerCase();
  if (mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac")) return "m4a";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("wav")) return "wav";
  if (mime.includes("mpeg") || mime.includes("mp3")) return "mp3";
  return "webm";
}

async function getBearerAuthToken(): Promise<string | null> {
  const currentUser = AuthService.getCurrentUser();
  if (!currentUser || AuthService.isGuestUser(currentUser)) {
    return null;
  }
  try {
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
}

async function requestBackgroundSync(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const syncManager = (registration as ServiceWorkerRegistration & {
      sync?: { register: (tag: string) => Promise<void> };
    }).sync;
    if (syncManager && typeof syncManager.register === "function") {
      await syncManager.register(BACKGROUND_SYNC_TAG);
    }
  } catch {
    // Background Sync API is optional (unsupported on Safari/Firefox); online listener handles fallback
  }
}

async function postOfflineEvidence(
  token: string,
  body: Record<string, unknown>,
): Promise<Response> {
  return fetch("/api/learning/offline-evidence", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
}

let activeSyncPromise: Promise<{
  syncedMutations: number;
  syncedEvidence: number;
  syncedDeltas: number;
  failedCount: number;
  remainingCount: number;
}> | null = null;

function isPermanentClientRejection(status: number): boolean {
  return status === 400 || status === 403 || status === 409 || status === 413 || status === 422;
}

export const OfflineSyncService = {
  /**
   * Cache lesson locally for offline availability
   */
  async cacheLessonForOffline(lesson: Lesson): Promise<void> {
    await localDb.lessons.put(lesson);
  },

  /**
   * Fetch cached lesson when offline
   */
  async getCachedLesson(lessonId: string): Promise<Lesson | undefined> {
    return await localDb.lessons.get(lessonId);
  },

  /**
   * Save progress locally and queue for background sync with Last-Write-Wins (LWW)
   */
  async recordProgressOffline(progress: StudentProgress, remoteServerTimestamp?: string): Promise<void> {
    // 1. Conflict resolution: Check if local record has a newer timestamp than server
    const existing = await localDb.progress.get(progress.id);
    if (existing && remoteServerTimestamp) {
      const localTime = new Date(existing.updatedAt || existing.lastAccessedAt || 0).getTime();
      const serverTime = new Date(remoteServerTimestamp).getTime();
      // If server version is strictly newer, adopt server version
      if (serverTime > localTime) {
        await localDb.progress.put({ ...progress, updatedAt: remoteServerTimestamp });
        return;
      }
    }

    // 2. Update local IndexedDB storage
    const updatedAt = progress.updatedAt || progress.lastAccessedAt || new Date().toISOString();
    const updatedProgress: StudentProgress = { ...progress, updatedAt };
    await localDb.progress.put(updatedProgress);

    // 3. Queue mutation if offline or if immediate Core sync fails
    const enqueueMutation = async () => {
      await localDb.syncQueue.add({
        type: "UPDATE_PROGRESS",
        payload: updatedProgress as unknown as Record<string, unknown>,
        createdAt: updatedAt,
        synced: false,
      });
      await requestBackgroundSync();
    };

    if (typeof window !== "undefined" && !navigator.onLine) {
      await enqueueMutation();
      return;
    }

    const token = await getBearerAuthToken();
    if (!token) {
      await enqueueMutation();
      return;
    }

    try {
      const response = await postOfflineEvidence(token, {
        id: `prog_${updatedProgress.id}_${Date.parse(updatedAt) || Date.now()}`.replace(/[^A-Za-z0-9_:-]/g, "_").slice(0, 128),
        type: "curriculum_progress",
        courseId: updatedProgress.courseId,
        lessonId: updatedProgress.lessonId,
        observedAt: updatedAt,
        payload: updatedProgress as unknown as Record<string, unknown>,
      });
      if (!response.ok) {
        await enqueueMutation();
      }
    } catch {
      await enqueueMutation();
    }
  },

  /**
   * Enqueue spoken audio or formative learning evidence for offline persistence
   */
  async enqueueEvidence(
    item: Omit<OfflineEvidenceQueueItem, "id" | "createdAt" | "syncAttempts" | "status">
  ): Promise<string> {
    const id = `ev_offline_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
    const queueItem: OfflineEvidenceQueueItem = {
      ...item,
      id,
      createdAt: Date.now(),
      syncAttempts: 0,
      status: "pending",
    };
    await localDb.evidenceQueue.add(queueItem);
    await requestBackgroundSync();
    return id;
  },

  /**
   * Enqueue a local learner model delta for synchronization
   */
  async enqueueLearnerModelDelta(
    learnerId: string,
    deltaKey: string,
    deltaValue: Record<string, unknown>
  ): Promise<string> {
    const id = `delta_${learnerId}_${deltaKey}_${Date.now()}`.replace(/[^A-Za-z0-9_:-]/g, "_").slice(0, 128);
    const deltaItem: LocalLearnerModelDelta = {
      id,
      learnerId,
      deltaKey,
      deltaValue,
      updatedAt: Date.now(),
      synced: 0,
    };
    await localDb.learnerModelDeltas.put(deltaItem);
    await requestBackgroundSync();
    return id;
  },

  /**
   * Enqueue a deferred speaking retry for offline or mic-unavailable learners.
   * Always sets `masteryGranted: false` so mastery is never granted without server audio evaluation.
   */
  async enqueueDeferredSpeakingRetry(input: {
    learnerId: string;
    courseId: string;
    lessonId: string;
    activityId: string;
    competencyIds: string[];
    reason: DeferredSpeakingReason;
    audioBlob?: Blob;
    audioDurationMs?: number;
    transcript?: string;
    prompt?: string;
  }): Promise<string> {
    const id = `${input.learnerId}_${input.courseId}_${input.lessonId}_${input.activityId}`;
    const now = Date.now();
    const existing = await localDb.deferredSpeakingQueue.get(id);
    const hasAudio = Boolean(input.audioBlob && input.audioBlob.size > 0);
    const item: DeferredSpeakingRetryItem = {
      id,
      learnerId: input.learnerId,
      courseId: input.courseId,
      lessonId: input.lessonId,
      activityId: input.activityId,
      competencyIds: input.competencyIds,
      reason: input.reason,
      status: hasAudio ? "queued_for_upload" : "awaiting_recording",
      masteryGranted: false,
      ...(hasAudio ? { audioBlob: input.audioBlob, audioDurationMs: input.audioDurationMs } : {}),
      ...(input.transcript ? { transcript: input.transcript } : {}),
      ...(input.prompt ? { prompt: input.prompt } : {}),
      syncAttempts: hasAudio ? 0 : existing?.syncAttempts ?? 0,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await localDb.deferredSpeakingQueue.put(item);
    if (hasAudio) {
      await requestBackgroundSync();
    }
    return id;
  },

  /**
   * List deferred/queued speaking retry items optionally filtered by learner, course, or lesson.
   */
  async listDeferredSpeakingRetries(filter?: {
    learnerId?: string;
    courseId?: string;
    lessonId?: string;
  }): Promise<DeferredSpeakingRetryItem[]> {
    const all =
      filter?.courseId && filter?.lessonId
        ? await localDb.deferredSpeakingQueue
            .where("[courseId+lessonId]")
            .equals([filter.courseId, filter.lessonId])
            .toArray()
        : await localDb.deferredSpeakingQueue.toArray();
    return all.filter((item) => {
      if (filter?.learnerId && item.learnerId !== filter.learnerId) return false;
      if (filter?.courseId && item.courseId !== filter.courseId) return false;
      if (filter?.lessonId && item.lessonId !== filter.lessonId) return false;
      return true;
    });
  },

  /**
   * Remove a deferred speaking retry item strictly after real spoken audio evaluation succeeds.
   */
  async resolveDeferredSpeakingRetry(id: string): Promise<void> {
    await localDb.deferredSpeakingQueue.delete(id);
  },

  /**
   * Count total pending (including retryable failed) offline items
   */
  async getPendingSyncCount(): Promise<number> {
    const pendingMutations = await localDb.syncQueue.filter((m) => !m.synced).count();
    const pendingEvidence = await localDb.evidenceQueue
      .filter((item) => item.status !== "failed" || (item.syncAttempts || 0) < MAX_SYNC_ATTEMPTS)
      .count();
    const pendingDeferredSpeaking = await localDb.deferredSpeakingQueue
      .filter((item) => item.status !== "failed" || (item.syncAttempts || 0) < MAX_SYNC_ATTEMPTS)
      .count();
    const pendingDeltas = await localDb.learnerModelDeltas.where("synced").equals(0).count();
    return pendingMutations + pendingEvidence + pendingDeferredSpeaking + pendingDeltas;
  },

  /**
   * Sync all pending mutations, evidence, and learner model deltas when authenticated and online.
   * Serialized with an in-flight mutex so overlapping online/SW-sync/visibility events cannot
   * double-upload spoken-evidence audio or race on IndexedDB records.
   */
  async processPendingSyncQueue(): Promise<{
    syncedMutations: number;
    syncedEvidence: number;
    syncedDeltas: number;
    failedCount: number;
    remainingCount: number;
  }> {
    if (activeSyncPromise) {
      return activeSyncPromise;
    }

    const run = async () => {
      if (typeof window !== "undefined" && !navigator.onLine) {
        const remainingCount = await this.getPendingSyncCount();
        return { syncedMutations: 0, syncedEvidence: 0, syncedDeltas: 0, failedCount: 0, remainingCount };
      }

      const token = await getBearerAuthToken();
      if (!token) {
        const remainingCount = await this.getPendingSyncCount();
        return { syncedMutations: 0, syncedEvidence: 0, syncedDeltas: 0, failedCount: 0, remainingCount };
      }

      let syncedMutations = 0;
      let syncedEvidence = 0;
      let syncedDeltas = 0;
      let failedCount = 0;

      // 1. Process syncQueue mutations via governed Core API
      const pendingMutations = await localDb.syncQueue.filter((m) => !m.synced).toArray();
      for (const item of pendingMutations) {
        try {
          if (item.type === "UPDATE_PROGRESS") {
            const payload = item.payload as Record<string, unknown>;
            const mutationId = `mut_${item.id ?? Date.now()}_${Date.parse(item.createdAt) || Date.now()}`
              .replace(/[^A-Za-z0-9_:-]/g, "_")
              .slice(0, 128);
            const response = await postOfflineEvidence(token, {
              id: mutationId,
              type: "curriculum_progress",
              courseId: typeof payload.courseId === "string" ? payload.courseId : undefined,
              lessonId: typeof payload.lessonId === "string" ? payload.lessonId : undefined,
              observedAt: item.createdAt || new Date().toISOString(),
              payload,
            });
            if (!response.ok) {
              if (isPermanentClientRejection(response.status) && item.id !== undefined) {
                await localDb.syncQueue.update(item.id, { synced: true });
              }
              throw new Error(`Progress sync failed: ${response.status}`);
            }
          }
          if (item.id !== undefined) {
            await localDb.syncQueue.delete(item.id);
            syncedMutations++;
          }
        } catch (err) {
          failedCount++;
          console.error("Sync failed for mutation item:", item.id, err);
        }
      }

      // 2. Recover stale "syncing" items (e.g., interrupted tab close) and retry pending/retryable-failed evidence
      const retryableEvidence = await localDb.evidenceQueue
        .filter((item) => item.status === "pending" || item.status === "syncing" || (item.status === "failed" && (item.syncAttempts || 0) < MAX_SYNC_ATTEMPTS))
        .toArray();
      for (const item of retryableEvidence) {
        let permanentRejection = false;
        try {
          await localDb.evidenceQueue.update(item.id, { status: "syncing" });
          if (item.type === "spoken_production" && item.audioBlob) {
            const formData = new FormData();
            const ext = audioExtensionForBlob(item.audioBlob);
            formData.set("audio", item.audioBlob, `${item.id}.${ext}`);
            const payload = item.payload as Record<string, unknown>;
            formData.set("courseId", String(payload.courseId || ""));
            formData.set("lessonId", String(payload.lessonId || ""));
            formData.set("activityId", String(payload.activityId || ""));
            formData.set("durationMs", String(payload.audioDurationMs || 0));
            if (typeof payload.transcript === "string") formData.set("transcript", payload.transcript);
            const response = await fetch("/api/learning/spoken-evidence", {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
              body: formData,
            });
            if (!response.ok) {
              permanentRejection = isPermanentClientRejection(response.status);
              throw new Error(`Spoken evidence sync failed: ${response.status}`);
            }
          } else {
            const response = await postOfflineEvidence(token, {
              id: item.id,
              learnerId: item.learnerId,
              competencyId: item.competencyId,
              type: "activity_result",
              payload: item.payload,
              courseId: item.payload.courseId,
              lessonId: item.payload.lessonId,
              activityId: item.payload.activityId,
              observedAt: new Date(item.createdAt).toISOString(),
            });
            if (!response.ok) {
              permanentRejection = isPermanentClientRejection(response.status);
              throw new Error(`Offline evidence sync failed: ${response.status}`);
            }
          }
          await localDb.evidenceQueue.delete(item.id);
          syncedEvidence++;
        } catch {
          failedCount++;
          await localDb.evidenceQueue.update(item.id, {
            status: "failed",
            syncAttempts: permanentRejection ? MAX_SYNC_ATTEMPTS : (item.syncAttempts || 0) + 1,
          });
        }
      }

      // 2b. Upload deferred speaking retries ONLY when a real recorded audioBlob exists.
      // Items with status === "awaiting_recording" (mic unavailable/denied) MUST remain pending
      // with masteryGranted: false until the learner records real spoken audio.
      const uploadableDeferredSpeaking = await localDb.deferredSpeakingQueue
        .filter(
          (item) =>
            Boolean(item.audioBlob)
            && (item.status === "queued_for_upload"
              || item.status === "syncing"
              || (item.status === "failed" && (item.syncAttempts || 0) < MAX_SYNC_ATTEMPTS)),
        )
        .toArray();
      for (const item of uploadableDeferredSpeaking) {
        if (!item.audioBlob) continue;
        let permanentRejection = false;
        try {
          await localDb.deferredSpeakingQueue.update(item.id, { status: "syncing", updatedAt: Date.now() });
          const formData = new FormData();
          const ext = audioExtensionForBlob(item.audioBlob);
          formData.set("audio", item.audioBlob, `${item.activityId}.${ext}`);
          formData.set("courseId", item.courseId);
          formData.set("lessonId", item.lessonId);
          formData.set("activityId", item.activityId);
          formData.set("durationMs", String(item.audioDurationMs || 0));
          if (item.transcript) formData.set("transcript", item.transcript);
          const response = await fetch("/api/learning/spoken-evidence", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: formData,
          });
          if (!response.ok) {
            permanentRejection = isPermanentClientRejection(response.status);
            throw new Error(`Deferred speaking sync failed: ${response.status}`);
          }
          await localDb.deferredSpeakingQueue.delete(item.id);
          syncedEvidence++;
        } catch {
          failedCount++;
          await localDb.deferredSpeakingQueue.update(item.id, {
            status: "failed",
            syncAttempts: permanentRejection ? MAX_SYNC_ATTEMPTS : (item.syncAttempts || 0) + 1,
            updatedAt: Date.now(),
          });
        }
      }

      // 3. Process learner model deltas end-to-end via governed Core API before marking synced
      const pendingDeltas = await localDb.learnerModelDeltas.where("synced").equals(0).toArray();
      for (const delta of pendingDeltas) {
        try {
          const safeDeltaId = `lmd_${delta.id}`.replace(/[^A-Za-z0-9_:-]/g, "_").slice(0, 128);
          const courseId = typeof delta.deltaValue.courseId === "string" ? delta.deltaValue.courseId : undefined;
          const lessonId = typeof delta.deltaValue.lessonId === "string" ? delta.deltaValue.lessonId : undefined;
          const competencyId = typeof delta.deltaValue.competencyId === "string" ? delta.deltaValue.competencyId : undefined;
          const response = await postOfflineEvidence(token, {
            id: safeDeltaId,
            learnerId: delta.learnerId,
            competencyId,
            type: "preference_update",
            courseId,
            lessonId,
            observedAt: new Date(delta.updatedAt).toISOString(),
            payload: {
              offlineLearnerModelDelta: true,
              deltaKey: delta.deltaKey,
              deltaValue: delta.deltaValue,
            },
          });
          if (!response.ok) {
            if (isPermanentClientRejection(response.status)) {
              await localDb.learnerModelDeltas.update(delta.id, { synced: -1 });
            }
            throw new Error(`Learner model delta sync failed: ${response.status}`);
          }
          await localDb.learnerModelDeltas.update(delta.id, { synced: 1 });
          syncedDeltas++;
        } catch (err) {
          failedCount++;
          console.error("Sync failed for delta item:", delta.id, err);
        }
      }

      const remainingCount = await this.getPendingSyncCount();
      return { syncedMutations, syncedEvidence, syncedDeltas, failedCount, remainingCount };
    };

    activeSyncPromise = run().finally(() => {
      activeSyncPromise = null;
    });
    return activeSyncPromise;
  },

  /**
   * Cache audio blob locally in IndexedDB for offline model listening playback
   */
  async cacheAudioLocally(
    courseId: string,
    lessonId: string,
    activityId: string,
    audioBlob: Blob,
    mimeType = "audio/mpeg",
  ): Promise<void> {
    const id = `${courseId}_${lessonId}_${activityId}`;
    await localDb.audioCache.put({
      id,
      courseId,
      lessonId,
      activityId,
      audioBlob,
      mimeType,
      cachedAt: Date.now(),
    });
  },

  /**
   * Retrieve cached audio blob for offline model listening playback
   */
  async getCachedAudio(
    courseId: string,
    lessonId: string,
    activityId: string,
  ): Promise<{ blob: Blob; mimeType: string } | null> {
    const id = `${courseId}_${lessonId}_${activityId}`;
    const cached = await localDb.audioCache.get(id);
    if (!cached) return null;
    return { blob: cached.audioBlob, mimeType: cached.mimeType };
  },

  /**
   * Count total cached audio assets
   */
  async getCachedAudioCount(): Promise<number> {
    return await localDb.audioCache.count();
  },
};
