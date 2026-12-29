import Dexie, { type Table, type DexieOptions } from "dexie";
import type { Lesson, StudentProgress } from "@lurexa/types";


export interface SyncMutation {
  id?: number;
  type: "UPDATE_PROGRESS" | "SUBMIT_QUIZ" | "SPOKEN_EVIDENCE" | "LEARNER_MODEL_DELTA";
  payload: Record<string, unknown>;
  createdAt: string;
  synced: boolean;
}

export interface OfflineEvidenceQueueItem {
  id: string;
  learnerId: string;
  competencyId: string;
  type: "spoken_production" | "create_apply" | "quiz" | "formative_check";
  payload: Record<string, unknown>;
  audioBlob?: Blob;
  createdAt: number;
  syncAttempts: number;
  status: "pending" | "syncing" | "failed";
}

export interface LocalLearnerModelDelta {
  id: string;
  learnerId: string;
  deltaKey: string;
  deltaValue: Record<string, unknown>;
  updatedAt: number;
  synced: number; // 0 for false, 1 for true
}

export interface OfflineAudioCacheItem {
  id: string; // key: `${courseId}_${lessonId}_${activityId}`
  courseId: string;
  lessonId: string;
  activityId: string;
  audioBlob: Blob;
  mimeType: string;
  cachedAt: number;
}

export type DeferredSpeakingReason =
  | "offline"
  | "mic_unavailable"
  | "mic_permission_denied"
  | "upload_failed";

export interface DeferredSpeakingRetryItem {
  id: string;
  learnerId: string;
  courseId: string;
  lessonId: string;
  activityId: string;
  competencyIds: string[];
  reason: DeferredSpeakingReason;
  status: "awaiting_recording" | "queued_for_upload" | "syncing" | "failed";
  /** Invariant: queued or deferred speaking never grants mastery before server audio evaluation. */
  masteryGranted: false;
  audioBlob?: Blob;
  audioDurationMs?: number;
  transcript?: string;
  prompt?: string;
  syncAttempts: number;
  createdAt: number;
  updatedAt: number;
}

export class LurexaLocalDatabase extends Dexie {
  lessons!: Table<Lesson, string>;
  progress!: Table<StudentProgress, string>;
  syncQueue!: Table<SyncMutation, number>;
  evidenceQueue!: Table<OfflineEvidenceQueueItem, string>;
  learnerModelDeltas!: Table<LocalLearnerModelDelta, string>;
  audioCache!: Table<OfflineAudioCacheItem, string>;
  deferredSpeakingQueue!: Table<DeferredSpeakingRetryItem, string>;

  constructor(options?: DexieOptions) {
    super("LurexaOfflineDB", options);

    this.version(1).stores({
      lessons: "id, moduleId",
      progress: "id, studentId, lessonId",
      syncQueue: "++id, type, synced, createdAt",
    });

    this.version(2).stores({
      lessons: "id, moduleId, order",
      progress: "id, studentId, lessonId, updatedAt",
      syncQueue: "++id, type, synced, createdAt",
      evidenceQueue: "id, learnerId, competencyId, status, createdAt",
      learnerModelDeltas: "id, learnerId, deltaKey, synced, updatedAt",
    });

    this.version(3).stores({
      lessons: "id, moduleId, order",
      progress: "id, studentId, lessonId, updatedAt",
      syncQueue: "++id, type, synced, createdAt",
      evidenceQueue: "id, learnerId, competencyId, status, createdAt",
      learnerModelDeltas: "id, learnerId, deltaKey, synced, updatedAt",
      audioCache: "id, courseId, lessonId, cachedAt",
    });

    this.version(4).stores({
      lessons: "id, moduleId, order",
      progress: "id, studentId, lessonId, updatedAt",
      syncQueue: "++id, type, synced, createdAt",
      evidenceQueue: "id, learnerId, competencyId, status, createdAt",
      learnerModelDeltas: "id, learnerId, deltaKey, synced, updatedAt",
      audioCache: "id, courseId, lessonId, cachedAt",
      deferredSpeakingQueue: "id, learnerId, [courseId+lessonId], status, updatedAt",
    });
  }
}

export const localDb = new LurexaLocalDatabase();