import { NextRequest, NextResponse } from "next/server";
import {
  MinorGovernanceError,
  recordGuardianConsent,
  recordSchoolDpa,
  revokeGuardianConsent,
  revokeSchoolDpa,
} from "@lurexa/backend/core/minor-governance.server";
import { parseJsonBodyWithSchema, z } from "@lurexa/backend/core/request-validation.server";
import { getServerFirebaseAuth, getServerFirestore } from "@lurexa/backend/firebase-admin.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_NO_STORE = {
  "Cache-Control": "private, no-store, max-age=0",
};

const INACTIVE_ADMIN_STATUSES = new Set([
  "suspended",
  "revoked",
  "inactive",
  "removed",
  "disabled",
  "deleted",
  "pending_guardian_consent",
]);

async function requireActiveSuperAdmin(authorization: string | null): Promise<{ uid: string }> {
  if (!authorization?.startsWith("Bearer ")) {
    throw new Error("Authentication is required.");
  }
  const token = await getServerFirebaseAuth().verifyIdToken(authorization.slice(7));
  if (token.role !== "super_admin") {
    throw new Error("Superadmin access is required.");
  }
  const userSnap = await getServerFirestore().collection("users").doc(token.uid).get();
  const status = String(userSnap.data()?.status ?? "active").trim().toLowerCase();
  if (!userSnap.exists || INACTIVE_ADMIN_STATUSES.has(status)) {
    throw new Error("Superadmin access is disabled for inactive or uninitialized accounts.");
  }
  return { uid: token.uid };
}

const governanceActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("record_guardian_consent"),
    learnerId: z.string().trim().min(1).max(128),
    guardianName: z.string().trim().min(2).max(120),
    guardianEmail: z.string().trim().email().max(254),
    guardianRelationship: z.string().trim().max(64).optional(),
    guardianConfirmed18Plus: z.boolean(),
    scope: z.enum(["free_only", "paid_and_free"]),
    status: z.enum(["pending", "verified"]).optional(),
    verificationMethod: z.enum([
      "guardian_written_form",
      "guardian_whatsapp_verified",
      "guardian_email_verified",
      "school_dpa",
      "admin_manual_review",
    ]),
    evidenceRef: z.string().trim().max(500).optional(),
    organizationId: z.string().trim().max(128).optional(),
  }),
  z.object({
    action: z.literal("revoke_guardian_consent"),
    consentId: z.string().trim().min(1).max(128),
    reason: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("record_school_dpa"),
    organizationId: z.string().trim().min(1).max(128),
    schoolName: z.string().trim().min(2).max(160),
    signatoryName: z.string().trim().min(2).max(120),
    signatoryEmail: z.string().trim().email().max(254),
    signatoryRole: z.string().trim().max(100).optional(),
    documentRef: z.string().trim().min(2).max(500),
    minAgeYears: z.number().int().min(10).max(17).optional(),
    maxAgeYears: z.number().int().min(10).max(17).optional(),
    allowsPaidTiers: z.boolean().optional(),
    signedAt: z.string().trim().min(10).max(64),
    expiresAt: z.string().trim().min(10).max(64),
  }),
  z.object({
    action: z.literal("revoke_school_dpa"),
    dpaId: z.string().trim().min(1).max(128),
    reason: z.string().trim().max(500).optional(),
  }),
]);

function mapErrorResponse(error: unknown, fallback: string): NextResponse {
  if (error instanceof MinorGovernanceError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode, headers: PRIVATE_NO_STORE },
    );
  }
  const message = error instanceof Error ? error.message : fallback;
  const lower = message.toLowerCase();
  const status = lower.includes("authentication")
    ? 401
    : lower.includes("superadmin") || lower.includes("forbidden")
      ? 403
      : 400;
  return NextResponse.json({ error: message }, { status, headers: PRIVATE_NO_STORE });
}

export async function GET(request: NextRequest) {
  try {
    await requireActiveSuperAdmin(request.headers.get("authorization"));
    const db = getServerFirestore();
    const learnerId = request.nextUrl.searchParams.get("learnerId")?.trim();
    const organizationId = request.nextUrl.searchParams.get("organizationId")?.trim();

    const consentsQuery = learnerId
      ? db.collection("guardian_consents").where("learnerId", "==", learnerId).limit(100)
      : db.collection("guardian_consents").limit(100);
    const dpaQuery = organizationId
      ? db.collection("school_dpa_records").where("organizationId", "==", organizationId).limit(100)
      : db.collection("school_dpa_records").limit(100);

    const [consentsSnap, dpaSnap] = await Promise.all([consentsQuery.get(), dpaQuery.get()]);
    return NextResponse.json(
      {
        guardianConsents: consentsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
        schoolDpaRecords: dpaSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() })),
      },
      { headers: PRIVATE_NO_STORE },
    );
  } catch (error) {
    return mapErrorResponse(error, "Unable to load minor governance records.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireActiveSuperAdmin(request.headers.get("authorization"));
    const parsed = await parseJsonBodyWithSchema(request, governanceActionSchema, { maxBytes: 16 * 1024 });
    if (!parsed.ok) {
      return parsed.response;
    }

    const body = parsed.data;
    switch (body.action) {
      case "record_guardian_consent": {
        const record = await recordGuardianConsent({
          learnerId: body.learnerId,
          guardianName: body.guardianName,
          guardianEmail: body.guardianEmail,
          guardianRelationship: body.guardianRelationship,
          guardianConfirmed18Plus: body.guardianConfirmed18Plus,
          scope: body.scope,
          status: body.status,
          verificationMethod: body.verificationMethod,
          evidenceRef: body.evidenceRef,
          organizationId: body.organizationId,
          adminActorId: admin.uid,
        });
        return NextResponse.json({ record }, { status: 201, headers: PRIVATE_NO_STORE });
      }
      case "revoke_guardian_consent": {
        const record = await revokeGuardianConsent({
          consentId: body.consentId,
          adminActorId: admin.uid,
          reason: body.reason,
        });
        return NextResponse.json({ record }, { status: 200, headers: PRIVATE_NO_STORE });
      }
      case "record_school_dpa": {
        const record = await recordSchoolDpa({
          organizationId: body.organizationId,
          schoolName: body.schoolName,
          signatoryName: body.signatoryName,
          signatoryEmail: body.signatoryEmail,
          signatoryRole: body.signatoryRole,
          documentRef: body.documentRef,
          minAgeYears: body.minAgeYears,
          maxAgeYears: body.maxAgeYears,
          allowsPaidTiers: body.allowsPaidTiers,
          signedAt: body.signedAt,
          expiresAt: body.expiresAt,
          adminActorId: admin.uid,
        });
        return NextResponse.json({ record }, { status: 201, headers: PRIVATE_NO_STORE });
      }
      case "revoke_school_dpa": {
        const record = await revokeSchoolDpa({
          dpaId: body.dpaId,
          adminActorId: admin.uid,
          reason: body.reason,
        });
        return NextResponse.json({ record }, { status: 200, headers: PRIVATE_NO_STORE });
      }
    }
  } catch (error) {
    return mapErrorResponse(error, "Unable to update minor governance ledger.");
  }
}
