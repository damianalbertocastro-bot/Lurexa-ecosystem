import { getServerFirestore } from "./firebase-admin.server";
import type { TeachPublicCredentialRecord } from "@lurexa/types";

export interface VerifiedEducatorSummary {
  educatorId: string;
  fullName: string;
  institutionId: string;
  institutionName: string;
  highestCredentialId: string;
  highestCredentialTitle: string;
  earnedCredentialsCount: number;
  verificationCode: string;
  issuedAt: string;
  status: "active" | "revoked";
}

export interface BulkVerificationResult {
  validCodes: VerifiedEducatorSummary[];
  invalidCodes: string[];
  totalChecked: number;
  totalValid: number;
}

const CANONICAL_CODE_PATTERN = /^LTX-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

function mapPublicCredentialToSummary(record: TeachPublicCredentialRecord): VerifiedEducatorSummary {
  return {
    educatorId: record.verificationCode,
    fullName: record.educatorDisplayName,
    institutionId: "lurexa-verified-registry",
    institutionName: "Lurexa Teach Verified Registry",
    highestCredentialId: record.credentialId,
    highestCredentialTitle: record.credentialName,
    earnedCredentialsCount: 1,
    verificationCode: record.verificationCode,
    issuedAt: record.awardedAt,
    status: record.status === "valid" ? "active" : "revoked",
  };
}

export class TeachDirectoryService {
  /**
   * Searches verified educators strictly from Firestore `teachPublicCredentials`
   * (no fabricated fallback entries).
   */
  public static async searchVerifiedEducators(input: {
    credentialId?: string;
    institutionId?: string;
  }): Promise<VerifiedEducatorSummary[]> {
    const database = getServerFirestore();
    let query: FirebaseFirestore.Query = database
      .collection("teachPublicCredentials")
      .where("status", "==", "valid");

    if (input.credentialId) {
      query = query.where("credentialId", "==", input.credentialId);
    }

    const snapshot = await query.limit(50).get();
    return snapshot.docs.map((docSnap) =>
      mapPublicCredentialToSummary(docSnap.data() as TeachPublicCredentialRecord),
    );
  }

  /**
   * Performs authoritative bulk verification of canonical `LTX-...` public
   * teacher credential codes strictly against Firestore `teachPublicCredentials`.
   */
  public static async verifyBulkCodes(codes: string[]): Promise<BulkVerificationResult> {
    const database = getServerFirestore();
    const validCodes: VerifiedEducatorSummary[] = [];
    const invalidCodes: string[] = [];

    for (const rawCode of codes.slice(0, 100)) {
      const cleanCode = rawCode.trim().toUpperCase();
      if (!CANONICAL_CODE_PATTERN.test(cleanCode)) {
        invalidCodes.push(rawCode);
        continue;
      }

      const snapshot = await database.collection("teachPublicCredentials").doc(cleanCode).get();
      if (!snapshot.exists) {
        invalidCodes.push(rawCode);
        continue;
      }

      const record = snapshot.data() as TeachPublicCredentialRecord;
      if (record.status !== "valid") {
        invalidCodes.push(rawCode);
        continue;
      }

      validCodes.push(mapPublicCredentialToSummary(record));
    }

    return {
      validCodes,
      invalidCodes,
      totalChecked: Math.min(codes.length, 100),
      totalValid: validCodes.length,
    };
  }
}
