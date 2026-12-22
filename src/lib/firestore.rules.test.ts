// @vitest-environment node
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, getDocs, serverTimestamp } from "firebase/firestore";

/**
 * Firestore security-rule verification against the local emulator.
 *
 * Run with:  npm run test:rules
 * (which wraps the suite in `firebase emulators:exec --only firestore`).
 * Without a running emulator the suite skips itself so `npm run test`
 * stays green on machines without the emulator.
 */

const emulatorUp = await fetch("http://localhost:4400/emulators", {
  signal: AbortSignal.timeout(1500),
})
  .then((r) => r.ok)
  .catch(() => false);

const d = emulatorUp ? describe : describe.skip;

const ALICE = "alice-uid-1";
const BOB = "bob-uid-2";
const CAROL = "carol-uid-3";
const emailFor = (uid: string) => `${uid}@example.com`;
const ALICE_EMAIL = emailFor(ALICE);
const BOB_EMAIL = emailFor(BOB);
const CAROL_EMAIL = emailFor(CAROL);

const rules = readFileSync("firestore.rules", "utf8");
let testEnv: RulesTestEnvironment;

const authed = (uid: string, overrides: { email?: string; email_verified?: boolean; invited?: boolean } = {}) =>
  testEnv.authenticatedContext(uid, {
    email: overrides.email ?? emailFor(uid),
    email_verified: overrides.email_verified ?? true,
  }).firestore();
const unauthed = () => testEnv.unauthenticatedContext().firestore();

/** Seeds owner-managed invitation documents without going through rules. */
const seedInvites = async (invites: Record<string, unknown> = {
  [ALICE_EMAIL]: { active: true },
  [BOB_EMAIL]: { active: true },
}) => {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    for (const [email, data] of Object.entries(invites)) {
      await ctx.firestore().doc(`invites/${email}`).set(data as Record<string, unknown>);
    }
  });
};

const portfolioShape = {
  uid: ALICE,
  snapshot: { stocks: [{ ticker: "RELIANCE" }], trades: [], watchlist: [], alerts: [], fnoTrades: [] },
};

d("firestore.rules — portfolios/{uid}", () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: "demo-zenfolio-rules",
      firestore: { rules },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedInvites();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it("round trips confirmed and legacy contracts only for their owner", async () => {
    const legacy = {id:"old",symbol:"DEMO",instrumentType:"PE",entryPrice:18,exitPrice:12,lots:2,lotSize:25,status:"Closed Loss"};
    const fnoTrades = [legacy,{...legacy,id:"new",side:"short",chargesInr:0,settlementKind:"trade",status:"Closed Profit"}];
    const path = "portfolios/"+ALICE;
    const ref = authed(ALICE).doc(path);
    await assertSucceeds(ref.set({uid:ALICE,snapshot:{...portfolioShape.snapshot,fnoTrades}}));
    expect((await ref.get()).data()?.snapshot.fnoTrades).toEqual(fnoTrades);
    await assertFails(authed(BOB).doc(path).get());
    await assertFails(authed(BOB).doc(path).update({"snapshot.fnoTrades":[]}));
  });

  it("lets an owner create, read, update and delete their own snapshot", async () => {
    const alice = authed(ALICE);

    await assertSucceeds(
      alice.doc(`portfolios/${ALICE}`).set({ ...portfolioShape, snapshot: { stocks: [], trades: [], watchlist: [], alerts: [], fnoTrades: [] } }),
    );
    await assertSucceeds(alice.doc(`portfolios/${ALICE}`).get());

    await assertSucceeds(
      alice
        .doc(`portfolios/${ALICE}`)
        .update({ snapshot: portfolioShape.snapshot, uid: ALICE }),
    );
    await assertSucceeds(alice.doc(`portfolios/${ALICE}`).delete());
  });

  it("denies another authenticated user reading or writing the snapshot", async () => {
    const bob = authed(BOB);
    await assertSucceeds(
      authed(ALICE).doc(`portfolios/${ALICE}`).set(portfolioShape),
    );

    await assertFails(bob.doc(`portfolios/${ALICE}`).get());
    await assertFails(bob.doc(`portfolios/${ALICE}`).set({ ...portfolioShape, uid: BOB }));
    await assertFails(bob.doc(`portfolios/${ALICE}`).update({ snapshot: {} }));
    await assertFails(bob.doc(`portfolios/${ALICE}`).delete());
  });

  it("denies unauthenticated access", async () => {
    const anon = unauthed();
    await assertFails(anon.doc(`portfolios/${ALICE}`).get());
    await assertFails(anon.doc(`portfolios/${ALICE}`).set(portfolioShape));
  });

  it("rejects create/update when the payload uid does not match the document id (WITH CHECK analogue)", async () => {
    const alice = authed(ALICE);
    await assertFails(alice.doc(`portfolios/${ALICE}`).set({ ...portfolioShape, uid: BOB }));
    await assertFails(
      alice.doc(`portfolios/${ALICE}`).set(portfolioShape).then(() =>
        alice.doc(`portfolios/${ALICE}`).update({ uid: BOB }),
      ),
    );
  });

  it("denies writes that omit the uid field entirely", async () => {
    const alice = authed(ALICE);
    const { uid: _uid, ...withoutUid } = portfolioShape;
    await assertFails(alice.doc(`portfolios/${ALICE}`).set(withoutUid));
  });

  it("rejects unknown top-level fields, so a client cannot drift the schema", async () => {
    const alice = authed(ALICE);
    await assertFails(
      alice.doc(`portfolios/${ALICE}`).set({ ...portfolioShape, role: "admin" }),
    );
  });

  it("rejects a snapshot whose arrays exceed the storage bounds", async () => {
    const alice = authed(ALICE);
    const oversized = Array.from({ length: 1001 }, (_, i) => ({ ticker: `S${i}` }));
    await assertFails(
      alice.doc(`portfolios/${ALICE}`).set({
        uid: ALICE,
        snapshot: {
          stocks: oversized,
          trades: [],
          watchlist: [],
          alerts: [],
          fnoTrades: [],
        },
      }),
    );
  });

  it("bounds the execution ledger at 10000 fills", async () => {
    const alice = authed(ALICE);
    const base = { stocks: [], trades: [], watchlist: [], alerts: [], fnoTrades: [] };
    const fills = (count: number) =>
      Array.from({ length: count }, (_, index) => ({ id: `indmoney:${index}` }));

    await assertSucceeds(
      alice.doc(`portfolios/${ALICE}`).set({
        uid: ALICE,
        snapshot: { ...base, executions: fills(10000) },
      }),
    );

    await assertFails(
      alice.doc(`portfolios/${ALICE}`).set({
        uid: ALICE,
        snapshot: { ...base, executions: fills(10001) },
      }),
    );
  }, 30000);
});

d("firestore.rules — users/{uid}", () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: "demo-zenfolio-rules",
      firestore: { rules },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedInvites();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it("lets an owner write and read their own profile", async () => {
    const alice = authed(ALICE);
    await assertSucceeds(
      alice.doc(`users/${ALICE}`).set({ uid: ALICE, displayName: "Alice" }),
    );
    await assertSucceeds(alice.doc(`users/${ALICE}`).get());
  });

  it("denies another user and unauthenticated access to a profile", async () => {
    await assertSucceeds(
      authed(ALICE).doc(`users/${ALICE}`).set({ uid: ALICE, displayName: "Alice" }),
    );

    await assertFails(authed(BOB).doc(`users/${ALICE}`).get());
    await assertFails(
      authed(BOB).doc(`users/${ALICE}`).set({ uid: BOB, displayName: "Hijacked" }),
    );
    await assertFails(unauthed().doc(`users/${ALICE}`).get());
  });

  it("rejects an over-long displayName and unknown profile fields", async () => {
    const alice = authed(ALICE);
    await assertFails(
      alice.doc(`users/${ALICE}`).set({ uid: ALICE, displayName: "x".repeat(101) }),
    );
    await assertFails(
      alice.doc(`users/${ALICE}`).set({ uid: ALICE, displayName: "Alice", isAdmin: true }),
    );
  });
});

d("firestore.rules — users/{uid}/private/brokerConnection", () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: "demo-zenfolio-rules",
      firestore: { rules },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedInvites();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  const path = () => `users/${ALICE}/private/brokerConnection`;
  const connection = {
    uid: ALICE,
    provider: "indmoney",
    ciphertext: "ciphertext-material",
    iv: "initialization-vector",
    keyVersion: 1,
    expiresAt: "2026-11-02T00:00:00.000Z",
    syncedAt: null,
    updatedAt: new Date(),
  };

  it("lets an owner create, read, update, and delete the sealed connection", async () => {
    const alice = authed(ALICE);

    await assertSucceeds(alice.doc(path()).set(connection));
    await assertSucceeds(alice.doc(path()).get());
    await assertSucceeds(
      alice.doc(path()).update({ syncedAt: "2026-11-01T01:00:00.000Z", updatedAt: new Date() }),
    );
    await assertSucceeds(alice.doc(path()).delete());
  });

  it("accepts the browser's serverTimestamp() writes", async () => {
    const alice = authed(ALICE);

    await assertSucceeds(
      alice.doc(path()).set({ ...connection, updatedAt: serverTimestamp() }),
    );
    await assertSucceeds(
      alice.doc(path()).update({
        syncedAt: "2026-11-01T01:00:00.000Z",
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it("denies another user and unauthenticated access", async () => {
    await assertSucceeds(authed(ALICE).doc(path()).set(connection));

    await assertFails(authed(BOB).doc(path()).get());
    await assertFails(authed(BOB).doc(path()).set({ ...connection, uid: BOB }));
    await assertFails(authed(BOB).doc(path()).delete());
    await assertFails(unauthed().doc(path()).get());
  });

  it("rejects forged ownership and anything outside the field allowlist", async () => {
    const alice = authed(ALICE);

    await assertFails(alice.doc(path()).set({ ...connection, uid: BOB }));
    await assertFails(alice.doc(path()).set({ ...connection, provider: "other" }));
    await assertFails(alice.doc(path()).set({ ...connection, plaintextToken: "tok_123" }));
    await assertFails(alice.doc(path()).set({ ...connection, keyVersion: 2 }));
    await assertFails(alice.doc(path()).set({ ...connection, ciphertext: "" }));
    await assertFails(alice.doc(path()).set({ ...connection, ciphertext: "x".repeat(8193) }));
    await assertFails(alice.doc(path()).set({ ...connection, iv: "" }));
    await assertFails(alice.doc(path()).set({ ...connection, iv: "x".repeat(65) }));
    await assertFails(alice.doc(path()).set({ ...connection, syncedAt: 42 }));
  });

  it("refuses any other private document", async () => {
    await assertFails(
      authed(ALICE).doc(`users/${ALICE}/private/somethingElse`).set(connection),
    );
  });
});

d("firestore.rules — invitations", () => {
  beforeAll(async () => {
    testEnv = await initializeTestEnvironment({
      projectId: "demo-zenfolio-rules",
      firestore: { rules },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedInvites();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  const emptySnapshot = { stocks: [], trades: [], watchlist: [], alerts: [], fnoTrades: [] };

  it("denies a verified account without an invitation from every collection", async () => {
    const carol = authed(CAROL, { email: CAROL_EMAIL });
    await assertFails(carol.doc(`portfolios/${CAROL}`).set({ uid: CAROL, snapshot: emptySnapshot }));
    await assertFails(carol.doc(`portfolios/${ALICE}`).get());
    await assertFails(carol.doc(`users/${CAROL}`).set({ uid: CAROL, displayName: "Carol" }));

    // Invited users keep working.
    await assertSucceeds(authed(ALICE).doc(`portfolios/${ALICE}`).set(portfolioShape));
    await assertSucceeds(authed(ALICE).doc(`portfolios/${ALICE}`).get());
  });

  it("denies an inactive invitation until it is activated", async () => {
    await seedInvites({ [CAROL_EMAIL]: { active: false } });
    const carol = authed(CAROL, { email: CAROL_EMAIL });

    await assertFails(carol.doc(`portfolios/${CAROL}`).set({ uid: CAROL, snapshot: emptySnapshot }));

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(`invites/${CAROL_EMAIL}`).set({ active: true });
    });
    await assertSucceeds(carol.doc(`portfolios/${CAROL}`).set({ uid: CAROL, snapshot: emptySnapshot }));
  });

  it("denies an unverified token even when the email is invited", async () => {
    await seedInvites({ [CAROL_EMAIL]: { active: true } });
    const carol = authed(CAROL, { email: CAROL_EMAIL, email_verified: false });
    await assertFails(carol.doc(`portfolios/${CAROL}`).set({ uid: CAROL, snapshot: emptySnapshot }));
  });

  it("denies a token without an email claim", async () => {
    await seedInvites({ [CAROL_EMAIL]: { active: true } });
    const carol = testEnv.authenticatedContext(CAROL).firestore();
    await assertFails(carol.doc(`portfolios/${CAROL}`).set({ uid: CAROL, snapshot: emptySnapshot }));
  });

  it("allows reading only your own invitation and blocks writes and listing", async () => {
    await seedInvites({ [CAROL_EMAIL]: { active: true } });
    const carol = authed(CAROL, { email: CAROL_EMAIL });

    await assertSucceeds(carol.doc(`invites/${CAROL_EMAIL}`).get());
    await assertFails(carol.doc(`invites/${ALICE_EMAIL}`).get());
    await assertFails(getDocs(collection(carol, "invites")));
    await assertFails(carol.doc(`invites/${CAROL_EMAIL}`).set({ active: true }));
    await assertFails(carol.doc(`invites/${CAROL_EMAIL}`).update({ active: false }));
    await assertFails(carol.doc(`invites/${CAROL_EMAIL}`).delete());
  });
});
