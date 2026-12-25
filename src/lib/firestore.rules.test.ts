// @vitest-environment node
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, deleteField, getDocs, serverTimestamp } from "firebase/firestore";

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

d("firestore.rules — snapshot.ledger", () => {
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

  const path = `portfolios/${ALICE}`;
  const baseSnapshot = {
    stocks: [{ ticker: "RELIANCE" }],
    trades: [],
    watchlist: [],
    alerts: [],
    fnoTrades: [],
  };
  const mkStatement = (id: string, overrides: Record<string, unknown> = {}) => ({
    id,
    broker: "zerodha",
    venue: "NSE",
    route: "statement",
    payload: JSON.stringify([{
      sheet: "Trades",
      header: 1,
      columns: [{ raw: "Symbol", key: "symbol", field: "ticker", meaning: "security", index: 0 }],
      rows: [{ number: 2, values: ["RELIANCE"], kind: "BUY", errors: [] }],
    }]),
    charges: 12.5,
    adjustments: 0,
    ...overrides,
  });
  // Sorted ascending by id: statement0 < statementA < statementB < statementC.
  const statement0 = mkStatement('["hash-0","zerodha","NSE","statement"]');
  const statementA = mkStatement('["hash-a","zerodha","NSE","statement"]');
  const statementB = mkStatement('["hash-b","zerodha","NSE","statement"]');
  const statementC = mkStatement('["hash-c","zerodha","NSE","statement"]');

  const seedPortfolioWithLedger = async (ledger: Record<string, unknown>) => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().doc(path).set({
        uid: ALICE,
        snapshot: { ...baseSnapshot, ledger },
      });
    });
  };

  it("allows creating a portfolio with a valid v1 ledger and rejects invalid shapes or versions", async () => {
    const alice = authed(ALICE);
    const ref = alice.doc(path);
    const withLedger = (ledger: unknown) => ({
      uid: ALICE,
      snapshot: { ...baseSnapshot, ledger },
    });

    // Reject invalid ledger shapes and versions on create (before the doc exists).
    await assertFails(ref.set(withLedger(null)));
    await assertFails(ref.set(withLedger("invalid")));
    await assertFails(ref.set(withLedger({ version: 1 })));
    await assertFails(ref.set(withLedger({ statements: [] })));
    await assertFails(ref.set(withLedger({ version: 1, statements: [], extra: true })));
    await assertFails(ref.set(withLedger({ version: 2, statements: [] })));
    await assertFails(ref.set(withLedger({ version: "1", statements: [] })));
    await assertFails(ref.set(withLedger({ version: 1.5, statements: [] })));
    await assertFails(ref.set(withLedger({ version: 1, statements: "not-a-list" })));
    await assertFails(
      ref.set(withLedger({
        version: 1,
        statements: Array.from({ length: 1001 }, (_, i) => ({ id: `s${i}` })),
      })),
    );

    // Valid empty v1 ledger on create.
    await assertSucceeds(ref.set(withLedger({ version: 1, statements: [] })));
    await assertSucceeds(ref.delete());

    // Valid v1 ledger at the 1000-statement cap on create.
    await assertSucceeds(
      ref.set(withLedger({
        version: 1,
        statements: Array.from({ length: 1000 }, (_, i) => ({ id: `s${i}` })),
      })),
    );
    await assertSucceeds(ref.delete());

    // Valid realistic v1 ledger round-trips cleanly.
    const ledger = { version: 1, statements: [statementB] };
    await assertSucceeds(ref.set(withLedger(ledger)));
    expect((await ref.get()).data()?.snapshot.ledger).toEqual(ledger);
  }, 30000);

  it("allows updating a legacy portfolio without a ledger and upgrading it to a valid v1 ledger", async () => {
    const alice = authed(ALICE);
    const ref = alice.doc(path);

    await assertSucceeds(ref.set({ uid: ALICE, snapshot: baseSnapshot }));
    await assertSucceeds(
      ref.update({
        uid: ALICE,
        snapshot: { ...baseSnapshot, stocks: [{ ticker: "TCS" }] },
      }),
    );

    // Upgrading with an invalid ledger shape or non-v1 version is denied.
    await assertFails(ref.update({ "snapshot.ledger": null }));
    await assertFails(ref.update({ "snapshot.ledger": { version: 2, statements: [] } }));
    await assertFails(
      ref.update({ "snapshot.ledger": { version: 1, statements: [], extra: true } }),
    );

    // Upgrading with a valid v1 ledger succeeds.
    const ledger = { version: 1, statements: [statementB] };
    await assertSucceeds(ref.update({ "snapshot.ledger": ledger }));
    expect((await ref.get()).data()?.snapshot.ledger).toEqual(ledger);
  });

  it("denies full set() or update() replacing snapshot without ledger when one exists", async () => {
    const alice = authed(ALICE);
    const ref = alice.doc(path);
    await seedPortfolioWithLedger({ version: 1, statements: [statementB] });

    await assertFails(ref.set({ uid: ALICE, snapshot: baseSnapshot }));
    await assertFails(ref.update({ uid: ALICE, snapshot: baseSnapshot }));
    await assertFails(ref.update({ "snapshot.ledger": deleteField() }));
    await assertFails(
      ref.set({ uid: ALICE, snapshot: { ...baseSnapshot, ledger: null } }),
    );
  });

  it("denies deleting, mutating, or replacing an existing statement in ledger.statements", async () => {
    const alice = authed(ALICE);
    const ref = alice.doc(path);
    await seedPortfolioWithLedger({ version: 1, statements: [statementA, statementB] });

    // Deletions.
    await assertFails(
      ref.set({ uid: ALICE, snapshot: { ...baseSnapshot, ledger: { version: 1, statements: [statementA] } } }),
    );
    await assertFails(
      ref.update({ "snapshot.ledger.statements": [] }),
    );

    // Field mutation and extra property on an existing statement.
    await assertFails(
      ref.set({
        uid: ALICE,
        snapshot: {
          ...baseSnapshot,
          ledger: {
            version: 1,
            statements: [statementA, { ...statementB, charges: 99 }],
          },
        },
      }),
    );
    await assertFails(
      ref.update({
        "snapshot.ledger.statements": [statementA, { ...statementB, payload: "[]" }],
      }),
    );
    await assertFails(
      ref.update({
        "snapshot.ledger.statements": [statementA, { ...statementB, extra: true }],
      }),
    );

    // Same-length replacement and duplicate-to-drop replacement.
    await assertFails(
      ref.update({ "snapshot.ledger.statements": [statementA, statementC] }),
    );
    await assertFails(
      ref.update({ "snapshot.ledger.statements": [statementA, statementA] }),
    );

    // Extra field added directly to snapshot.ledger.
    await assertFails(
      ref.update({ "snapshot.ledger.extra": true }),
    );
  });

  it("allows appending a new statement in sorted order via set() or update()", async () => {
    const alice = authed(ALICE);
    const ref = alice.doc(path);
    await seedPortfolioWithLedger({ version: 1, statements: [statementB] });

    // Insert statementA at index 0 before existing statementB via set().
    await assertSucceeds(
      ref.set({
        uid: ALICE,
        snapshot: {
          ...baseSnapshot,
          ledger: { version: 1, statements: [statementA, statementB] },
        },
      }),
    );

    // Insert statement0 at index 0 before statementA and statementB via update().
    await assertSucceeds(
      ref.update({
        "snapshot.ledger": {
          version: 1,
          statements: [statement0, statementA, statementB],
        },
      }),
    );
    expect((await ref.get()).data()?.snapshot.ledger.statements).toEqual([
      statement0,
      statementA,
      statementB,
    ]);

    // Still enforces the 1000-statement ceiling on update.
    await assertFails(
      ref.update({
        "snapshot.ledger.statements": [
          statement0,
          statementA,
          statementB,
          ...Array.from({ length: 998 }, (_, i) => ({ id: `extra-${i}` })),
        ],
      }),
    );
  }, 30000);

  it("allows non-ledger partial updates via mergeFields or dot-path update without dropping ledger", async () => {
    const alice = authed(ALICE);
    const ref = alice.doc(path);
    const ledger = { version: 1, statements: [statementB] };
    await seedPortfolioWithLedger(ledger);

    // Mirrors firestorePortfolioStore.saveSnapshot() mergeFields path.
    await assertSucceeds(
      ref.set(
        {
          uid: ALICE,
          snapshot: { ...baseSnapshot, stocks: [{ ticker: "TCS" }] },
          updatedAt: serverTimestamp(),
        },
        {
          mergeFields: [
            "uid",
            "updatedAt",
            "snapshot.stocks",
            "snapshot.trades",
            "snapshot.watchlist",
            "snapshot.alerts",
            "snapshot.fnoTrades",
          ],
        },
      ),
    );
    expect((await ref.get()).data()?.snapshot.ledger).toEqual(ledger);

    // Mirrors broker sync updateMask: ["uid", "snapshot.stocks", "snapshot.executions"].
    await assertSucceeds(
      ref.update({
        uid: ALICE,
        "snapshot.stocks": [{ ticker: "INFY" }],
        "snapshot.executions": [{ id: "indmoney:1" }],
      }),
    );
    expect((await ref.get()).data()?.snapshot.ledger).toEqual(ledger);
    expect((await ref.get()).data()?.snapshot.stocks).toEqual([{ ticker: "INFY" }]);
  });

  it("denies changing or downgrading ledger.version while preserving future version updates", async () => {
    const alice = authed(ALICE);
    const ref = alice.doc(path);
    await seedPortfolioWithLedger({ version: 1, statements: [statementB] });

    await assertFails(
      ref.set({
        uid: ALICE,
        snapshot: { ...baseSnapshot, ledger: { version: 0, statements: [statementB] } },
      }),
    );
    await assertFails(ref.update({ "snapshot.ledger.version": 2 }));

    // Future v2 document (e.g., seeded by migration/Admin SDK).
    await seedPortfolioWithLedger({ version: 2, statements: [statementB] });
    await assertSucceeds(ref.update({ "snapshot.stocks": [{ ticker: "HDFCBANK" }] }));
    await assertFails(ref.update({ "snapshot.ledger.version": 1 }));
    await assertFails(ref.set({ uid: ALICE, snapshot: baseSnapshot }));
  });

  it("denies another authenticated user from reading or updating snapshot.ledger", async () => {
    const bob = authed(BOB);
    const ref = bob.doc(path);
    await seedPortfolioWithLedger({ version: 1, statements: [statementB] });

    await assertFails(ref.get());
    await assertFails(
      ref.update({
        "snapshot.ledger": { version: 1, statements: [statementA, statementB] },
      }),
    );
    await assertFails(ref.update({ "snapshot.ledger.statements": [] }));
    await assertFails(
      ref.set({
        uid: BOB,
        snapshot: { ...baseSnapshot, ledger: { version: 1, statements: [] } },
      }),
    );
  });
});
