import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import {
  buildWriteOperation,
  createEdgeFirebaseAuth,
  createEdgeFirestore,
  decodeFirestoreValue,
  encodeFirestoreValue,
} from "../../packages/backend/src/core/firestore-edge-rest.server";

describe("Cloudflare Edge Firestore v1 REST & Auth Adapter", () => {
  it("encodes and decodes Firestore primitive, timestamp, array, and nested map values", () => {
    const nowIso = "2026-12-30T20:00:00.000Z";
    const sample = {
      str: "hello",
      intVal: 42,
      doubleVal: 3.14,
      boolVal: true,
      nil: null,
      undef: undefined,
      ts: Timestamp.fromDate(new Date(nowIso)),
      date: new Date(nowIso),
      arr: ["A1.M1", 2, { ok: true }],
      nested: { a: "x", ignored: undefined },
    };

    const encoded = encodeFirestoreValue(sample);
    assert.ok("mapValue" in encoded);
    const decoded = decodeFirestoreValue(encoded) as Record<string, unknown>;
    assert.equal(decoded.str, "hello");
    assert.equal(decoded.intVal, 42);
    assert.equal(decoded.doubleVal, 3.14);
    assert.equal(decoded.boolVal, true);
    assert.equal(decoded.nil, null);
    assert.equal("undef" in decoded, false);
    assert.equal(decoded.ts, nowIso);
    assert.equal(decoded.date, nowIso);
    assert.deepEqual(decoded.arr, ["A1.M1", 2, { ok: true }]);
    assert.deepEqual(decoded.nested, { a: "x" });
  });

  it("maps FieldValue sentinels and dot-notation update paths to REST transforms and masks", () => {
    const docName = "projects/lurexa-app/databases/(default)/documents/courses/c1";
    const updateOp = buildWriteOperation(docName, "update", {
      title: "Updated",
      "payload.learnerForm": FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
      attempts: FieldValue.increment(1),
      moduleIds: FieldValue.arrayUnion("m2"),
      oldTags: FieldValue.arrayRemove("legacy"),
    });

    assert.deepEqual(updateOp.currentDocument, { exists: true });
    assert.deepEqual(updateOp.update?.fields, { title: { stringValue: "Updated" } });
    assert.deepEqual(
      new Set(updateOp.updateMask?.fieldPaths ?? []),
      new Set(["title", "payload.learnerForm"]),
    );
    const transforms = updateOp.updateTransforms ?? [];
    assert.equal(transforms.length, 4);
    assert.deepEqual(
      transforms.find((t) => t.fieldPath === "updatedAt"),
      { fieldPath: "updatedAt", setToServerValue: "REQUEST_TIME" },
    );
    assert.deepEqual(
      transforms.find((t) => t.fieldPath === "attempts"),
      { fieldPath: "attempts", increment: { integerValue: "1" } },
    );
    assert.deepEqual(
      transforms.find((t) => t.fieldPath === "moduleIds"),
      { fieldPath: "moduleIds", appendMissingElements: { values: [{ stringValue: "m2" }] } },
    );
    assert.deepEqual(
      transforms.find((t) => t.fieldPath === "oldTags"),
      { fieldPath: "oldTags", removeAllFromArray: { values: [{ stringValue: "legacy" }] } },
    );

    const createOp = buildWriteOperation(docName, "create", { title: "New", status: "draft" });
    assert.deepEqual(createOp.currentDocument, { exists: false });
    assert.equal(createOp.updateMask, undefined);
  });

  it("supports structuredQuery, getAll ordering, batch commit, and transaction commit/rollback", async () => {
    const requests: Array<{ url: string; method: string; body?: string }> = [];
    let failTransaction = false;

    const fakeSa = await generateFakeServiceAccount();
    const mockFetch = async (input: string, init?: RequestInit): Promise<Response> => {
      const method = init?.method ?? "GET";
      const bodyStr = typeof init?.body === "string" ? init.body : undefined;
      requests.push({ url: input, method, body: bodyStr });

      if (input === "https://oauth2.googleapis.com/token") {
        return Response.json({ access_token: "mock-oauth-token", expires_in: 3600 });
      }
      if (input.endsWith(":runQuery")) {
        return Response.json([
          {
            document: {
              name: "projects/lurexa-app/databases/(default)/documents/educatorProfiles/u1",
              fields: { status: { stringValue: "approved" } },
            },
          },
          { readTime: "2026-12-30T20:00:00Z" },
        ]);
      }
      if (input.endsWith(":batchGet")) {
        return Response.json([
          { missing: "projects/lurexa-app/databases/(default)/documents/users/u-missing" },
          {
            found: {
              name: "projects/lurexa-app/databases/(default)/documents/users/u-found",
              fields: { displayName: { stringValue: "Ana" } },
            },
          },
        ]);
      }
      if (input.endsWith(":beginTransaction")) {
        return Response.json({ transaction: "tx-123" });
      }
      if (input.endsWith(":commit")) {
        return Response.json({ writeResults: [] });
      }
      if (input.endsWith(":rollback")) {
        return Response.json({});
      }
      if (method === "GET" && input.includes("/users/u-missing")) {
        return new Response("Not Found", { status: 404 });
      }
      return Response.json({
        name: "projects/lurexa-app/databases/(default)/documents/users/u-found",
        fields: { displayName: { stringValue: "Ana" } },
      });
    };

    const db = createEdgeFirestore(fakeSa, mockFetch);

    // Structured query with compositeFilter, orderBy, limit
    const qSnap = await db
      .collection("educatorProfiles")
      .where("status", "==", "approved")
      .where("rejectionReason", "==", null)
      .orderBy("updatedAt", "desc")
      .limit(5)
      .get();
    assert.equal(qSnap.size, 1);
    assert.equal(qSnap.docs[0]?.id, "u1");
    assert.equal(qSnap.docs[0]?.data()?.status, "approved");

    const queryReq = requests.find((r) => r.url.endsWith(":runQuery"));
    const parsedQuery = JSON.parse(queryReq?.body ?? "{}") as {
      structuredQuery?: {
        where?: { compositeFilter?: { op?: string; filters?: unknown[] } };
        orderBy?: Array<{ field?: { fieldPath?: string }; direction?: string }>;
        limit?: number;
      };
    };
    assert.equal(parsedQuery.structuredQuery?.where?.compositeFilter?.op, "AND");
    assert.equal(parsedQuery.structuredQuery?.where?.compositeFilter?.filters?.length, 2);
    assert.deepEqual(parsedQuery.structuredQuery?.orderBy, [
      { field: { fieldPath: "updatedAt" }, direction: "DESCENDING" },
    ]);
    assert.equal(parsedQuery.structuredQuery?.limit, 5);

    // getAll preserves input order
    const [foundSnap, missingSnap] = await db.getAll(
      db.collection("users").doc("u-found"),
      db.collection("users").doc("u-missing"),
    );
    assert.equal(foundSnap?.exists, true);
    assert.equal(foundSnap?.data()?.displayName, "Ana");
    assert.equal(missingSnap?.exists, false);

    // Batch commit
    const batch = db.batch();
    batch.set(db.collection("users").doc("u-found"), { updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    batch.delete(db.collection("users").doc("u-temp"));
    await batch.commit();
    assert.ok(requests.some((r) => r.url.endsWith(":commit") && (r.body ?? "").includes("u-temp")));

    // Transaction commit
    const txOut = await db.runTransaction(async (tx) => {
      const snap = await tx.get(db.collection("users").doc("u-found"));
      assert.equal("exists" in snap && snap.exists, true);
      tx.update(db.collection("users").doc("u-found"), { note: "ok" });
      return "committed";
    });
    assert.equal(txOut, "committed");
    assert.ok(requests.some((r) => r.url.endsWith(":commit") && (r.body ?? "").includes("tx-123")));

    // Transaction rollback on throw
    failTransaction = true;
    await assert.rejects(
      db.runTransaction(async () => {
        if (failTransaction) throw new Error("boom");
      }),
      /boom/,
    );
    assert.ok(requests.some((r) => r.url.endsWith(":rollback") && (r.body ?? "").includes("tx-123")));
  });

  it("rejects malformed or tampered Firebase ID tokens in createEdgeFirebaseAuth.verifyIdToken", async () => {
    const fakeSa = await generateFakeServiceAccount();
    const edgeAuth = createEdgeFirebaseAuth(fakeSa, async () =>
      Response.json({ keys: [] }),
    );
    await assert.rejects(edgeAuth.verifyIdToken("not-a-jwt"), /Invalid Firebase ID token format/);
    const fakeHeader = Buffer.from(JSON.stringify({ alg: "HS256", kid: "x" })).toString("base64url");
    const fakePayload = Buffer.from(JSON.stringify({ sub: "u1" })).toString("base64url");
    await assert.rejects(
      edgeAuth.verifyIdToken(`${fakeHeader}.${fakePayload}.sig`),
      /Unsupported Firebase ID token header/,
    );
  });
});

async function generateFakeServiceAccount() {
  const keyPair = await globalThis.crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["sign", "verify"],
  );
  const pkcs8 = await globalThis.crypto.subtle.exportKey("pkcs8", keyPair.privateKey);
  const b64 = Buffer.from(pkcs8).toString("base64");
  const lines = b64.match(/.{1,64}/g)?.join("\n") ?? b64;
  return {
    project_id: "lurexa-app",
    client_email: "test@lurexa-app.iam.gserviceaccount.com",
    private_key: `-----BEGIN PRIVATE KEY-----\n${lines}\n-----END PRIVATE KEY-----\n`,
  };
}
