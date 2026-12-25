/**
 * DEV-only fixture portfolio store. Reads return the synthetic snapshot; writes
 * are recorded in memory and never reach Firestore. Imported only from the
 * `import.meta.env.DEV` branch of `getPortfolioDataStore()`.
 */
import type { PortfolioDataStore } from "@/lib/data/types";
import type { PortfolioSnapshot } from "@/lib/data/snapshotTypes";
import { FIXTURE_DISPLAY_NAME, FIXTURE_USER_ID, buildFixtureSnapshot } from "./fixtureSnapshot";
import { getVisualTestVariant } from "./visualTestMode";

export interface FixtureWriteRecord {
  kind: "snapshot" | "displayName";
  userId: string;
  at: string;
}

const writeLog: FixtureWriteRecord[] = [];

/** Writes performed against the fixture store this session. Never persisted. */
export const getFixtureWriteLog = (): readonly FixtureWriteRecord[] => writeLog;

export const fixturePortfolioStore: PortfolioDataStore = {
  name: "firestore",
  async loadSnapshot(userId) {
    if (userId !== FIXTURE_USER_ID) return { status: "ok", snapshot: null };
    const snapshot: PortfolioSnapshot = buildFixtureSnapshot(getVisualTestVariant() === "loss" ? "loss" : "base");
    return { status: "ok", snapshot };
  },
  async saveSnapshot(userId) {
    writeLog.push({ kind: "snapshot", userId, at: new Date().toISOString() });
    return null;
  },
  async loadDisplayName(userId) {
    return userId === FIXTURE_USER_ID ? FIXTURE_DISPLAY_NAME : null;
  },
  async saveDisplayName(userId) {
    writeLog.push({ kind: "displayName", userId, at: new Date().toISOString() });
    return null;
  },
};
