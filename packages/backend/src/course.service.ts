import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { db } from "./firebase";
import { Course, Lesson } from "@lurexa/types";

export const CourseService = {
  /**
   * Lists courses in an organization. Organization managers (owner/admin/teacher)
   * may omit `publishedOnly`; non-manager student callers must pass `{ publishedOnly: true }`
   * or call `getPublishedCoursesByOrg`.
   */
  async getCoursesByOrg(orgId: string, options?: { publishedOnly?: boolean }): Promise<Course[]> {
    const constraints = options?.publishedOnly
      ? [where("orgId", "==", orgId), where("status", "==", "published")]
      : [where("orgId", "==", orgId)];
    const q = query(collection(db, "courses"), ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Course));
  },

  async getPublishedCoursesByOrg(orgId: string): Promise<Course[]> {
    return this.getCoursesByOrg(orgId, { publishedOnly: true });
  },

  async getCourseById(courseId: string): Promise<Course | null> {
    const ref = doc(db, "courses", courseId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as Course;
  },

  /** @deprecated Direct browser lesson reads are disabled. Use the authenticated Core learning API. */
  async getLessonById(lessonId: string): Promise<Lesson | null> {
    void lessonId;
    throw new Error(
      "Direct browser lesson reads are disabled. Use the authenticated Lurexa Core learning API.",
    );
  },

  /** @deprecated Authoritative course mutations must use the trusted Core API. */
  async saveCourse(course: Course): Promise<never> {
    void course;
    throw new Error(
      "Direct browser course writes are disabled. Use the authenticated Lurexa Core learning API.",
    );
  },
};