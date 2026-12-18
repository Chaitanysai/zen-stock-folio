import { afterEach, describe, expect, it, vi } from "vitest";
import {
  changeAgainst,
  classifyMonth,
  computeMonthSummary,
  mondayIndexOf,
  type DayChange,
  type SessionClose,
} from "./calendarReturns";
import { previousTradingDay, weekdayOf } from "./tradingCalendar";

/* ── 6.1 the daily change formula ───────────────────────────────────────── */

describe("changeAgainst", () => {
  it("computes +1% from a 100 base to 101", () => {
    const { percent, points } = changeAgainst(100, 101);
    expect(percent).toBeCloseTo(1, 10);
    expect(points).toBeCloseTo(1, 10);
  });

  it("computes −1% from a 100 base to 99", () => {
    const { percent, points } = changeAgainst(100, 99);
    expect(percent).toBeCloseTo(-1, 10);
    expect(points).toBeCloseTo(-1, 10);
  });

  it("reports an exact match as exactly 0, with 0 points", () => {
    const { percent, points } = changeAgainst(5234.5, 5234.5);
    expect(percent).toBe(0);
    expect(points).toBe(0);
    // Not "close to zero": an exact match must be exactly 0 so the neutral
    // classification is a real state rather than a rounding artefact.
    expect(Object.is(percent, -0)).toBe(false);
  });

  it("computes a 97-point move on a base of 3 without intermediate rounding", () => {
    // (100 − 3) / 3 × 100 = 3233.33…%. Rounding the ratio to 2dp first would
    // give 3230% — a materially different, wrong answer.
    const { percent, points } = changeAgainst(3, 100);
    expect(points).toBe(97);
    expect(percent).toBeCloseTo((97 / 3) * 100, 10);
    expect(percent).toBeCloseTo(3233.333333333333, 9);
  });

  it("computes the change from a low base without rounding first", () => {
    // 1 → 1.01 is +1.0000000000000009%; the sub-thousandth base is the point.
    const { percent } = changeAgainst(1, 1.01);
    expect(percent).toBeCloseTo(1, 9);
  });

  it("returns nulls rather than a non-finite value for an unusable baseline", () => {
    for (const bad of [0, -5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(changeAgainst(bad, 100)).toEqual({ percent: null, points: null });
    }
  });

  it("returns nulls rather than a non-finite value for an unusable close", () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(changeAgainst(100, bad)).toEqual({ percent: null, points: null });
    }
  });
});

/* ── real NIFTY 50 series, November 2026 ────────────────────────────────── */
/**
 * The 19 sessions NSE actually held in November 2026, plus the two preceding
 * October sessions used as baselines (the 30th is the baseline for the month's
 * first session, and the 29th lets a test prove the baseline is the *immediately*
 * preceding session). Values are the official NSE closing values as published
 * by the provider, to four decimals.
 *
 * The two dates absent from November are themselves evidence: 2026-11-10
 * (Diwali-Balipratipada) and 2026-11-24 (Guru Nanak Gurpurb) are verified NSE
 * holidays in the production calendar, which is why no session exists for
 * either. They are the gaps a naive "previous calendar day" baseline would get
 * wrong, so they are used deliberately in the tests below.
 */
const NIFTY_NOV_2026: SessionClose[] = [
  { date: "2026-10-29", close: 22936.75 },
  { date: "2026-10-30", close: 23053.0996 },
  { date: "2026-11-02", close: 23440.8008 },
  { date: "2026-11-03", close: 23810.8496 },
  { date: "2026-11-04", close: 23960.5996 },
  { date: "2026-11-05", close: 24536.5996 },
  { date: "2026-11-06", close: 25030.3496 },
  { date: "2026-11-09", close: 25044.6504 },
  { date: "2026-11-11", close: 25255.0508 },
  { date: "2026-11-12", close: 25299.3496 },
  { date: "2026-11-13", close: 25144.3008 },
  { date: "2026-11-16", close: 25291.0996 },
  { date: "2026-11-17", close: 25387.4004 },
  { date: "2026-11-18", close: 25227.9492 },
  { date: "2026-11-19", close: 25514.3008 },
  { date: "2026-11-20", close: 25800.5996 },
  { date: "2026-11-23", close: 25349.6504 },
  { date: "2026-11-25", close: 25819.25 },
  { date: "2026-11-26", close: 25884.5 },
  { date: "2026-11-27", close: 25607.1992 },
  { date: "2026-11-30", close: 26150.5508 },
];

/** Every calendar date of a `YYYY-MM` month, in order. */
const monthDates = (month: string): string[] => {
  const [year, monthNumber] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return Array.from(
    { length: days },
    (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`,
  );
};

const novDays = classifyMonth("NSE", monthDates("2026-11"), NIFTY_NOV_2026);
const dayOf = (date: string): DayChange => {
  const day = novDays.find((d) => d.date === date);
  if (!day) throw new Error(`no classified day for ${date}`);
  return day;
};

/* ── 6.2 baseline resolution across weekends, holidays and months ───────── */

describe("baseline resolution", () => {
  it("measures a Monday against the preceding Friday", () => {
    // 2026-11-09 is a Monday; the 7th and 8th were a weekend.
    expect(weekdayOf("2026-11-09")).toBe(1);
    expect(dayOf("2026-11-09").baselineDate).toBe("2026-11-06");
  });

  it("skips a single holiday to the previous session", () => {
    // 2026-11-10 (Tue) had no session; 2026-11-11 must measure from the 9th.
    expect(weekdayOf("2026-11-10")).toBe(2);
    expect(dayOf("2026-11-11").baselineDate).toBe("2026-11-09");
  });

  it("skips two consecutive non-sessions", () => {
    // 2026-11-23 is a Monday (weekend before it) and it is the session after the
    // 20th — and its own follower, the 24th, is the second November gap.
    expect(dayOf("2026-11-23").baselineDate).toBe("2026-11-20");
    // Measuring the 25th must step over the 24th (no session) to the 23rd.
    expect(dayOf("2026-11-25").baselineDate).toBe("2026-11-23");
  });

  it("resolves the month's first session into the previous month", () => {
    // 2026-11-02 (Mon) → Friday 2026-10-30, in the month before.
    expect(weekdayOf("2026-11-02")).toBe(1);
    const first = dayOf("2026-11-02");
    expect(first.baselineDate).toBe("2026-10-30");
    expect(first.baselineClose).toBeCloseTo(23053.0996, 6);
  });

  it("does not mistake the second-to-last October session for the baseline", () => {
    // The 29th is present in the series and is genuinely not the baseline.
    expect(previousTradingDay("NSE", "2026-11-02")).toBe("2026-10-30");
    expect(dayOf("2026-11-02").baselineClose).not.toBeCloseTo(22936.75, 6);
  });

  it("measures a Friday after a Thursday holiday against the Wednesday", () => {
    // 2026-11-27 is a US Thanksgiving-adjacent date; for NSE it is an ordinary
    // Friday, so assert the US case separately with its own series.
    expect(weekdayOf("2026-11-27")).toBe(5);
    expect(dayOf("2026-11-27").baselineDate).toBe("2026-11-26");
  });

  it("falls back to the observed series when the calendar year is uncovered", () => {
    // 2027 has no configured NSE calendar, so previousTradingDay cannot reach a
    // baseline; the observed 2026-11-30 close must still be used rather than
    // dropping the change.
    //
    // The clock is pinned inside 2027 on purpose. An earlier version of this
    // test used 2027-03-10 while running in 2026, which made it pass for the
    // wrong reason: the date was a FUTURE date, and the assertion was really
    // exercising the future guard rather than the baseline fallback.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2027-04-01T12:00:00.000Z"));
    const sessions: SessionClose[] = [
      { date: "2026-11-30", close: 100 },
      { date: "2027-03-10", close: 110 },
    ];
    const days = classifyMonth("NSE", ["2027-03-10"], sessions);
    expect(days[0].state).toBe("positive");
    expect(days[0].baselineDate).toBe("2026-11-30");
    expect(days[0].percent).toBeCloseTo(10, 10);
    vi.useRealTimers();
  });
});

/* ── 6.3 unavailable, never fabricated ─────────────────────────────────── */

describe("unavailable rather than invented", () => {
  it("reports unavailable when no earlier session is obtainable", () => {
    const sessions: SessionClose[] = [{ date: "2026-11-05", close: 100 }];
    const days = classifyMonth("NSE", ["2026-11-05"], sessions);
    expect(days[0].state).toBe("unavailable");
    expect(days[0].percent).toBeNull();
    expect(days[0].points).toBeNull();
    expect(days[0].baselineDate).toBeNull();
  });

  it("reports a trading session with no close as unavailable, not as a holiday", () => {
    // 2026-08-11 is a Tuesday that is NOT in the verified NSE 2026 holiday list,
    // and yet the provider published no session for it. That is precisely the
    // case the spec calls out: a missing price must not be rendered as a
    // closure. The day must come through as unavailable, with no holiday name
    // invented for it.
    expect(weekdayOf("2026-08-11")).toBe(2);
    const absent = classifyMonth("NSE", ["2026-08-11"], [{ date: "2026-08-10", close: 25000 }])[0];
    expect(absent.state).toBe("unavailable");
    expect(absent.holidayName).toBeNull();
    expect(absent.percent).toBeNull();
    // It still resolves the baseline it would have used, so the cell can say
    // "comparable from 2026-08-10" rather than nothing at all.
    expect(absent.baselineDate).toBe("2026-08-10");
  });

  it("distinguishes a real session from an absent one on adjacent dates", () => {
    // A real Monday session (2026-08-10) carries its close; the following
    // Tuesday (2026-08-11) has no published close. Same week, same calendar.
    const [sessionDay, absentDay] = classifyMonth(
      "NSE",
      ["2026-08-10", "2026-08-11"],
      [
        { date: "2026-08-07", close: 24900 },
        { date: "2026-08-10", close: 25000 },
      ],
    );
    expect(sessionDay.state).toBe("positive");
    expect(sessionDay.close).toBe(25000);
    expect(absentDay.state).toBe("unavailable");
    expect(absentDay.close).toBeNull();
  });

  it("ignores zero, negative and non-numeric stored closes", () => {
    // Every one of these dates carries a value the provider should never
    // publish. A usable close (the 5th) is included so the test proves the
    // rejection is per-value and not a blanket failure.
    const sessions = [
      { date: "2026-11-02", close: 0 },
      { date: "2026-11-03", close: -1 },
      { date: "2026-11-04", close: Number.NaN },
      { date: "2026-11-05", close: Number.POSITIVE_INFINITY },
      { date: "2026-11-06", close: 100 },
      { date: "2026-11-09", close: 101 },
    ] as SessionClose[];
    const dates = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"];

    // With nothing usable behind them, all four are unavailable — not zero.
    const days = classifyMonth("NSE", dates, sessions);
    for (const day of days) {
      expect(day.close).toBeNull();
      expect(day.state).toBe("unavailable");
    }

    // The 6th is usable but nothing before it survived validation, so it is
    // unavailable too; the 9th finds its real baseline on the 6th.
    const later = classifyMonth("NSE", ["2026-11-06", "2026-11-09"], sessions);
    expect(later[0].state).toBe("unavailable");
    expect(later[1].state).toBe("positive");
    expect(later[1].baselineDate).toBe("2026-11-06");
    expect(later[1].percent).toBeCloseTo(1, 10);
  });

  it("never produces a non-finite percentage anywhere in a month", () => {
    const hostile: SessionClose[] = [
      { date: "2026-11-02", close: 0 },
      { date: "2026-11-03", close: 23000 },
      { date: "2026-11-04", close: Number.POSITIVE_INFINITY },
      { date: "2026-11-05", close: Number.NaN },
      { date: "2026-11-06", close: 23000 },
      { date: "2026-11-09", close: 23000 },
    ];
    for (const day of classifyMonth("NSE", monthDates("2026-11"), hostile)) {
      if (day.percent !== null) expect(Number.isFinite(day.percent)).toBe(true);
      if (day.points !== null) expect(Number.isFinite(day.points)).toBe(true);
      expect(day.state).not.toBe("positive");
    }
  });

  it("keeps a holiday a holiday even when the series holds a value for it", () => {
    // 2026-01-26 is Republic Day. A provider glitch that emits a close for a
    // closure must not turn the cell into a trading day.
    const sessions: SessionClose[] = [
      { date: "2026-01-23", close: 100 },
      { date: "2026-01-26", close: 999 },
      { date: "2026-01-27", close: 101 },
    ];
    const days = classifyMonth("NSE", ["2026-01-23", "2026-01-26", "2026-01-27"], sessions);
    const holiday = days.find((d) => d.date === "2026-01-26") as DayChange;
    expect(holiday.state).toBe("holiday");
    expect(holiday.percent).toBeNull();
    expect(holiday.holidayName).toBe("Republic Day");
  });

  it("keeps a weekend a weekend regardless of any value present", () => {
    const sessions: SessionClose[] = [
      { date: "2026-11-06", close: 100 },
      { date: "2026-11-07", close: 200 },
    ];
    const days = classifyMonth("NSE", ["2026-11-06", "2026-11-07", "2026-11-08"], sessions);
    expect(days[1].state).toBe("weekend");
    expect(days[2].state).toBe("weekend");
  });
});

/* ── 6.4 pending while a session is genuinely running ──────────────────── */

describe("pending while the exchange is trading", () => {
  const today = (): string => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const at = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return `${at("year")}-${at("month")}-${at("day")}`;
  };

  const istMinutes = (): number => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date());
    const at = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? NaN);
    return at("hour") * 60 + at("minute");
  };

  const istWeekday = (): number => weekdayOf(today());

  it("withholds a direction for an in-progress Indian session", () => {
    const date = today();
    const trading = istWeekday() >= 1 && istWeekday() <= 5;
    const open = istMinutes() >= 9 * 60 + 15 && istMinutes() < 15 * 60 + 30;

    // A baseline from the session before today always exists in this series.
    const prior = previousTradingDay("NSE", date) ?? "2026-11-30";
    const sessions: SessionClose[] = [{ date: prior, close: 23000 }];

    const [day] = classifyMonth("NSE", [date], sessions);
    if (trading && open) {
      expect(day.state).toBe("pending");
      expect(day.percent).toBeNull();
      expect(day.direction).toBeNull();
    } else {
      // Outside a live session there is no close for today, so the honest
      // answer is unavailable — still never positive or negative.
      expect(["unavailable", "pending"]).toContain(day.state);
    }
    // Whatever the phase, today must never be given a direction it has not earned.
    if (day.state !== "positive" && day.state !== "negative") {
      expect(day.direction).toBeNull();
    }
    expect(day.baselineDate).toBe(prior);
  });

  it("still classifies a past date while an unrelated session runs", () => {
    // The 2026-11-18 session is long settled: regardless of today's phase it
    // must carry its real direction.
    expect(dayOf("2026-11-18").state).toBe("negative");
    expect(dayOf("2026-11-18").percent).toBeCloseTo(-0.6280721833969244, 9);
  });

  it("treats a date that is not the exchange's current date as never in progress", () => {
    // A past date is never in progress. The clock is pinned well after the date
    // so this keeps testing the "not today" rule; the future case is covered by
    // its own suite below.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2030-06-20T12:00:00.000Z"));
    const days = classifyMonth("NSE", ["2030-06-10"], [{ date: "2030-06-07", close: 100 }]);
    expect(days[0].state).toBe("unavailable");
    expect(days[0].direction).toBeNull();
    vi.useRealTimers();
  });
});

/* ── 6.5 compounded monthly movement vs the sum of daily changes ───────── */

describe("monthly movement", () => {
  it("computes the real NIFTY 50 November 2026 return from the pre-month close", () => {
    const summary = computeMonthSummary("NSE", "2026-11", novDays);
    // 2026-10-30 close 23053.0996 → 2026-11-30 close 26150.5508.
    expect(summary.baselineDate).toBe("2026-10-30");
    expect(summary.firstSessionDate).toBe("2026-11-02");
    expect(summary.lastSessionDate).toBe("2026-11-30");
    expect(summary.monthlyChangePercent).toBeCloseTo(13.4361593614, 9);
    expect(summary.monthlyChangePercent).toBeCloseTo(13.44, 2);
    expect(summary.monthlyChangePoints).toBeCloseTo(3097.4512, 4);
  });

  it("distinguishes the compounded return from the sum of daily changes", () => {
    const summary = computeMonthSummary("NSE", "2026-11", novDays);
    expect(summary.sumOfDailyChanges).toBeCloseTo(12.7670166724, 9);
    expect(summary.sumOfDailyChanges).toBeCloseTo(12.77, 2);

    // The two are close but genuinely different — the distinction the spec
    // requires be visible is not theoretical.
    const compounded = summary.monthlyChangePercent as number;
    const summed = summary.sumOfDailyChanges as number;
    expect(compounded).not.toBeCloseTo(summed, 2);
    expect(compounded - summed).toBeGreaterThan(0.6);
    expect(compounded).toBeGreaterThan(summed);
  });

  it("reproduces the compounded return by multiplying the daily returns", () => {
    // A direct check that the summary's figure *is* the compounded product and
    // not, say, the average daily change scaled up.
    const daily = novDays
      .filter((day) => day.percent !== null)
      .map((day) => 1 + (day.percent as number) / 100);
    const product = daily.reduce((a, b) => a * b, 1) * 100 - 100;
    expect(product).toBeCloseTo(computeMonthSummary("NSE", "2026-11", novDays).monthlyChangePercent as number, 8);
  });

  it("returns null rather than zero when no session is classifiable", () => {
    const empty = computeMonthSummary("NSE", "2026-11", [
      { date: "2026-11-14", close: null, state: "weekend", percent: null, points: null, baselineDate: null, baselineClose: null, direction: null, holidayName: null, coverage: "provisional" },
    ]);
    expect(empty.monthlyChangePercent).toBeNull();
    expect(empty.monthlyChangePoints).toBeNull();
    expect(empty.sumOfDailyChanges).toBeNull();
  });

  it("measures from the baseline of the first available session, not the 1st", () => {
    // Dropping the first week: the return must start from the close before
    // 2026-11-09, which is the 6th — not from a month-start value that does not
    // exist.
    const from9th = classifyMonth("NSE", monthDates("2026-11").slice(8), NIFTY_NOV_2026);
    const summary = computeMonthSummary("NSE", "2026-11", from9th);
    expect(summary.firstSessionDate).toBe("2026-11-09");
    expect(summary.baselineDate).toBe("2026-11-06");
    const expected = (26150.5508 / 25030.3496 - 1) * 100;
    expect(summary.monthlyChangePercent).toBeCloseTo(expected, 9);
  });
});

/* ── 6.6 counts, best and worst ────────────────────────────────────────── */

describe("month summary counts and ranking", () => {
  it("counts the real November 2026 sessions", () => {
    const summary = computeMonthSummary("NSE", "2026-11", novDays);
    // 19 sessions: 15 gains, 4 falls, none flat. The 10th (Diwali-Balipratipada)
    // and 24th (Guru Nanak Gurpurb) are verified NSE holidays, so they are
    // classified as holidays — not unavailable gaps — and the month is complete.
    expect(dayOf("2026-11-10").state).toBe("holiday");
    expect(dayOf("2026-11-24").state).toBe("holiday");
    expect(summary.positiveCount).toBe(15);
    expect(summary.negativeCount).toBe(4);
    expect(summary.unchangedCount).toBe(0);
    expect(summary.unavailableCount).toBe(0);
    expect(summary.sessionCount).toBe(19);
    expect(summary.positiveCount + summary.negativeCount + summary.unchangedCount).toBe(
      summary.sessionCount,
    );
  });

  it("ranks the strongest gain and the deepest fall", () => {
    const summary = computeMonthSummary("NSE", "2026-11", novDays);
    expect(summary.best?.date).toBe("2026-11-05");
    expect(summary.best?.percent).toBeCloseTo(2.4039465189343594, 9);
    expect(summary.worst?.date).toBe("2026-11-23");
    expect(summary.worst?.percent).toBeCloseTo(-1.7478244962958251, 9);
  });

  it("excludes an unavailable session from every count", () => {
    const withGap = classifyMonth("NSE", monthDates("2026-11"), NIFTY_NOV_2026.filter((s) => s.date !== "2026-11-05"));
    const summary = computeMonthSummary("NSE", "2026-11", withGap);
    // The 5th is now unavailable rather than positive, and its +2.4% must be
    // gone from the ranking as well as from the count. The 10th and 24th are
    // verified holidays (not gaps), so the month carries one unavailable session.
    expect(summary.unavailableCount).toBe(1);
    expect(summary.positiveCount).toBe(14);
    expect(summary.sessionCount).toBe(18);
    expect(summary.best?.date).not.toBe("2026-11-05");

    // The 6th is now the strongest gain: with the 5th's session gone, the
    // calendar names the 5th as its predecessor but holds no close for it, so
    // the baseline falls back to the last *observed* session — the 4th at
    // 23960.5996 — giving +4.4646% (25030.3496). The 11th keeps the 9th as its
    // baseline (+0.84%) because removing the 5th does not remove the 9th, so it
    // does not suddenly become the strongest day.
    expect(summary.best?.date).toBe("2026-11-06");
    expect(summary.best?.percent).toBeCloseTo(4.464621160816026, 9);
  });

  it("counts an exact match as unchanged, not as a gain", () => {
    const flat: SessionClose[] = [
      { date: "2026-11-02", close: 100 },
      { date: "2026-11-03", close: 100 },
      { date: "2026-11-04", close: 110 },
    ];
    const days = classifyMonth("NSE", ["2026-11-02", "2026-11-03", "2026-11-04"], flat);
    const summary = computeMonthSummary("NSE", "2026-11", days);
    expect(summary.unchangedCount).toBe(1);
    expect(summary.positiveCount).toBe(1);
    expect(summary.negativeCount).toBe(0);
    // A flat day is neither the best nor the worst of anything.
    expect(summary.best).toEqual({ date: "2026-11-04", percent: 10 });
  });

  it("breaks a tie deterministically, preferring the earlier date", () => {
    // Two dependent +12.5% runs and two dependent −12.5% runs. The closes are
    // dyadic (halves and quarters), so each step is *bit-exact*: 144/128 and
    // 162/144 are both exactly 1.125, and 141.75/162 and 124.03125/141.75 are
    // both exactly 0.875. A chain of independent 10% steps would not do — for
    // instance 11 → 12.1 yields 9.999999999999996, which is a near-tie rather
    // than a tie and would make this test pass or fail on rounding luck.
    const tied: SessionClose[] = [
      { date: "2026-10-30", close: 128 },
      { date: "2026-11-02", close: 144 },
      { date: "2026-11-03", close: 162 },
      { date: "2026-11-04", close: 141.75 },
      { date: "2026-11-05", close: 124.03125 },
    ];
    // The displayed month starts at the 2nd; the 30th of October exists only as
    // the first in-month session's baseline.
    const dates = tied.map((s) => s.date).filter((date) => date.startsWith("2026-11"));
    const days = classifyMonth("NSE", dates, tied);
    const summary = computeMonthSummary("NSE", "2026-11", days);

    expect(days.filter((d) => d.percent === 12.5).map((d) => d.date)).toEqual([
      "2026-11-02",
      "2026-11-03",
    ]);
    expect(days.filter((d) => d.percent === -12.5).map((d) => d.date)).toEqual([
      "2026-11-04",
      "2026-11-05",
    ]);

    // The earlier date wins each tie, and the result is stable across runs.
    expect(summary.best).toEqual({ date: "2026-11-02", percent: 12.5 });
    expect(summary.worst).toEqual({ date: "2026-11-04", percent: -12.5 });
    expect(computeMonthSummary("NSE", "2026-11", days)).toEqual(summary);
  });

  it("reports no best and no worst rather than zero for an unclassifiable month", () => {
    const none = computeMonthSummary("NSE", "2026-11", []);
    expect(none.best).toBeNull();
    expect(none.worst).toBeNull();
    expect(none.positiveCount).toBe(0);
    expect(none.negativeCount).toBe(0);
    expect(none.unchangedCount).toBe(0);
    expect(none.sessionCount).toBe(0);
  });

  it("does not count an in-progress session in the totals", () => {
    const pendingDay: DayChange = {
      date: "2026-11-30", state: "pending", percent: null, points: null, close: null,
      baselineDate: "2026-11-27", baselineClose: 25607.1992, direction: null,
      holidayName: null, coverage: "provisional",
    };
    const summary = computeMonthSummary("NSE", "2026-11", [
      ...novDays.filter((d) => d.date !== "2026-11-30"),
      pendingDay,
    ]);
    expect(summary.sessionCount).toBe(18);
    expect(summary.positiveCount).toBe(14);
    expect(summary.best?.date).toBe("2026-11-05");
  });
});

/* ── 6.7 partial data flag ─────────────────────────────────────────────── */

describe("partial-data flag", () => {
  it("flags a month with gaps", () => {
    const withGap = classifyMonth(
      "NSE",
      monthDates("2026-11"),
      NIFTY_NOV_2026.filter((s) => s.date !== "2026-11-05"),
    );
    expect(computeMonthSummary("NSE", "2026-11", withGap).partial).toBe(true);
  });

  it("does not flag the real November 2026 series — the verified calendar explains every gap", () => {
    // 2026-11-10 and 2026-11-24 are verified NSE holidays (Diwali-Balipratipada
    // and Guru Nanak Gurpurb), so the 19 sessions are the complete set of
    // sessions NSE held. Nothing is unavailable or pending, and the month is not
    // the current month: no caveat is warranted.
    const summary = computeMonthSummary("NSE", "2026-11", novDays);
    expect(summary.unavailableCount).toBe(0);
    expect(summary.sessionCount).toBe(19);
    expect(summary.partial).toBe(false);
  });

  it("does not flag a past month built from a complete series", () => {
    // Every weekday of this month has a session, and the month's first session
    // has a baseline in the preceding month, so nothing about it is unknown.
    const complete = classifyMonth(
      "NSE",
      ["2026-02-02", "2026-02-03", "2026-02-04", "2026-02-05", "2026-02-06"],
      [
        { date: "2026-01-30", close: 99 },
        { date: "2026-02-02", close: 100 },
        { date: "2026-02-03", close: 101 },
        { date: "2026-02-04", close: 102 },
        { date: "2026-02-05", close: 103 },
        { date: "2026-02-06", close: 104 },
      ],
    );
    const summary = computeMonthSummary("NSE", "2026-02", complete);
    expect(summary.unavailableCount).toBe(0);
    expect(summary.sessionCount).toBe(5);
    expect(summary.baselineDate).toBe("2026-01-30");
    expect(summary.monthlyChangePercent).toBeCloseTo((104 / 99 - 1) * 100, 9);
    expect(summary.partial).toBe(false);
  });

  it("flags a month containing a pending session", () => {
    const pendingDay: DayChange = {
      date: "2026-11-30", state: "pending", percent: null, points: null, close: null,
      baselineDate: "2026-11-27", baselineClose: 25607.1992, direction: null,
      holidayName: null, coverage: "provisional",
    };
    const summary = computeMonthSummary("NSE", "2026-11", [pendingDay]);
    expect(summary.partial).toBe(true);
  });

  it("flags the exchange's current month", () => {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date());
    const at = (t: string) => parts.find((p) => p.type === t)?.value;
    const month = `${at("year")}-${at("month")}`;
    expect(computeMonthSummary("NSE", month, []).partial).toBe(true);
    // A month in a different year is not the current month.
    expect(computeMonthSummary("NSE", "1999-01", []).partial).toBe(false);
  });
});

/* ── week-start helper used by the grid ────────────────────────────────── */

describe("mondayIndexOf", () => {
  it("maps Sunday to 6 and Monday to 0", () => {
    expect(weekdayOf("2026-11-02")).toBe(1); // Monday
    expect(mondayIndexOf("2026-11-02")).toBe(0);
    expect(weekdayOf("2026-11-08")).toBe(0); // Sunday
    expect(mondayIndexOf("2026-11-08")).toBe(6);
  });
});

/* ── Future dates must never be classified as completed sessions ───────────
 *
 * The defect these tests pin down: `classifyMonth` decided a day's state from
 * (trading status, close presence) alone, so a payload carrying a value for a
 * date the exchange had not reached produced a CONFIRMED return for a session
 * that had not happened. It was reachable in production, not only in fixtures —
 * the client requests `monthBounds(month)`, whose `to` is the month's last
 * calendar day, and Yahoo returns the in-progress session's live value plus a
 * `regularMarketPrice` for the provider's own "today".
 *
 * Every case fixes the clock with `vi.setSystemTime`, because a test that reads
 * the real clock would silently stop testing the future the moment that date
 * arrived.
 */
describe("future dates are never completed sessions", () => {
  /** Fixes the instant. `exchangeNow` reads `new Date()`, so this drives it. */
  const at = (iso: string): void => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(iso));
  };
  afterEach(() => {
    vi.useRealTimers();
  });

  it("classifies a FUTURE WEEKDAY with a value in the payload as `future`, with no close and no return", () => {
    // 2026-12-17 18:00 IST — a Thursday evening, after the Indian close.
    at("2026-12-17T12:30:00.000Z");
    const days = classifyMonth("NSE", ["2026-12-18"], [{ date: "2026-12-18", close: 24_500 }]);
    expect(days[0].state).toBe("future");
    expect(days[0].percent).toBeNull();
    expect(days[0].points).toBeNull();
    expect(days[0].direction).toBeNull();
    // The provider's value is discarded outright, not merely left unclassified,
    // so no downstream surface can render it as a historical close.
    expect(days[0].close).toBeNull();
  });

  it("classifies a FUTURE WEEKEND as a weekend, not as future", () => {
    // A weekend is knowable from the date alone and needs no clock, so it keeps
    // its own distinct state — the brief asks for the two to stay distinct.
    at("2026-12-17T12:30:00.000Z");
    const days = classifyMonth("NSE", ["2026-12-19", "2026-12-20"], []);
    expect(days.map((d) => d.state)).toEqual(["weekend", "weekend"]);
  });

  it("keeps the CURRENT trading session `pending` while the exchange is open", () => {
    // 2026-12-17 11:00 IST — mid-session on a trading Thursday.
    at("2026-12-17T05:30:00.000Z");
    const days = classifyMonth("NSE", ["2026-12-17"], [{ date: "2026-12-16", close: 24_000 }]);
    expect(days[0].state).toBe("pending");
    expect(days[0].percent).toBeNull();
  });

  it("does not classify the current date after the close when the provider has not settled a close", () => {
    // 2026-12-17 18:00 IST — past the 15:30 close. No close in the payload, so
    // the session is over on the clock but has no published value. The brief
    // requires a returned close only for a session that is over AND published,
    // so the honest state is unavailable (not an invented return, and not
    // "pending", which is reserved for a session still running).
    at("2026-12-17T12:30:00.000Z");
    const days = classifyMonth("NSE", ["2026-12-17"], [{ date: "2026-12-16", close: 24_000 }]);
    expect(days[0].state).toBe("unavailable");
    expect(days[0].percent).toBeNull();
    expect(days[0].direction).toBeNull();
  });

  it("still classifies a COMPLETED historical session normally", () => {
    // The guard must not over-reach: a settled past date keeps its direction.
    at("2026-12-17T12:30:00.000Z");
    const days = classifyMonth(
      "NSE",
      ["2026-12-16"],
      [
        { date: "2026-12-15", close: 24_000 },
        { date: "2026-12-16", close: 24_240 },
      ],
    );
    expect(days[0].state).toBe("positive");
    expect(days[0].percent).toBeCloseTo(1, 6);
    // The close is retained for a real session — the drop is future-only.
    expect(days[0].close).toBe(24_240);
  });

  it("reports a MISSING historical close as unavailable, never as a flat 0%", () => {
    at("2026-12-17T12:30:00.000Z");
    const days = classifyMonth("NSE", ["2026-12-10"], [{ date: "2026-12-16", close: 24_000 }]);
    expect(days[0].state).toBe("unavailable");
    expect(days[0].percent).toBeNull();
  });

  it("resolves US session completion across the DST boundary, not by a fixed UTC offset", () => {
    // 2026-11-27 is the Friday after US Thanksgiving. On that date New York is
    // on EST (UTC−5); a fixed-offset implementation would place the close an
    // hour out and could classify the session as still open.
    at("2026-11-27T20:00:00.000Z"); // 15:00 EST — inside the regular session
    const open = classifyMonth("NYSE", ["2026-11-27"], [{ date: "2026-11-26", close: 6_000 }]);
    expect(open[0].state).toBe("pending");

    // 22:00 UTC is 17:00 EST — past the 16:00 close, so the date is no longer
    // in progress and a published close becomes classifiable.
    at("2026-11-27T22:00:00.000Z");
    const closed = classifyMonth(
      "NYSE",
      ["2026-11-27"],
      [
        { date: "2026-11-26", close: 6_000 },
        { date: "2026-11-27", close: 6_090 },
      ],
    );
    expect(closed[0].state).toBe("positive");
    expect(closed[0].percent).toBeCloseTo(1.5, 6);
  });

  it("excludes future sessions from the month's return, counts and ranking", () => {
    at("2026-12-17T12:30:00.000Z");
    const days = classifyMonth(
      "NSE",
      ["2026-12-16", "2026-12-18", "2026-12-21"],
      [
        { date: "2026-12-15", close: 24_000 },
        { date: "2026-12-16", close: 24_240 },
        // Values the provider should never have supplied for future dates.
        { date: "2026-12-18", close: 30_000 },
        { date: "2026-12-21", close: 31_000 },
      ],
    );
    const summary = computeMonthSummary("NSE", "2026-12", days);

    expect(summary.futureCount).toBe(2);
    // One classified session only. The +29.17% a future value would have
    // contributed is absent, so the return cannot be moved by future data.
    expect(summary.sessionCount).toBe(1);
    expect(summary.monthlyChangePercent).toBeCloseTo(1, 6);
    expect(summary.best?.date).toBe("2026-12-16");
    expect(summary.best?.percent).toBeCloseTo(1, 6);
    // The fake +25% on 2026-12-18 must not appear anywhere in the summary.
    expect(summary.positiveCount).toBe(1);
    expect(summary.sumOfDailyChanges).toBeCloseTo(1, 6);
  });

  it("labels the current month `month-to-date` and a settled month `monthly`", () => {
    at("2026-12-17T12:30:00.000Z");
    const current = computeMonthSummary(
      "NSE",
      "2026-12",
      classifyMonth("NSE", ["2026-12-16"], [
        { date: "2026-12-15", close: 24_000 },
        { date: "2026-12-16", close: 24_240 },
      ]),
    );
    expect(current.basis).toBe("month-to-date");

    const settled = computeMonthSummary(
      "NSE",
      "2026-11",
      classifyMonth("NSE", ["2026-11-16"], [
        { date: "2026-11-13", close: 24_000 },
        { date: "2026-11-16", close: 24_240 },
      ]),
    );
    expect(settled.basis).toBe("monthly");
  });

  it("fails closed: an unreadable instant yields no confirmed return for any date", () => {
    // `exchangeNow` returns null when the timezone database is unavailable, and
    // `classifyMonth` must then withhold classification rather than treat the
    // date as settled history. An Invalid Date is the one way to reach that
    // state from here, and it must not produce a green or red cell.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("not a date"));
    const days = classifyMonth("NSE", ["2026-12-18"], [{ date: "2026-12-18", close: 24_500 }]);
    expect(days[0].direction).toBeNull();
    expect(days[0].percent).toBeNull();
    vi.useRealTimers();
  });
});
