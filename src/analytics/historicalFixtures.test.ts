import { describe, expect, it } from "vitest";
import { initialPatients } from "@/demo/fixtures";
import { serializeDemoData } from "@/demo/repository";
import { parseHistoricalFixture } from "./contracts";
import {
  dayHistoricalFixture,
  historicalFixtures,
  monthHistoricalFixture,
  weekHistoricalFixture,
  ytdHistoricalFixture,
} from "./historicalFixtures";

describe("historical analytics fixtures", () => {
  it("provides fixed, versioned fixtures for every supported period", () => {
    expect(Object.keys(historicalFixtures)).toEqual(["day", "week", "month", "ytd"]);
    expect(Object.values(historicalFixtures).map((fixture) => fixture.fixtureId)).toEqual([
      "medpriority-history-day",
      "medpriority-history-week",
      "medpriority-history-month",
      "medpriority-history-ytd",
    ]);
    expect(Object.values(historicalFixtures).every((fixture) => fixture.isSynthetic)).toBe(true);
    expect(
      Object.values(historicalFixtures).every((fixture) => fixture.anchorDate === "2026-08-31"),
    ).toBe(true);
  });

  it("uses fixed comparable ranges and complete, ordered bucket coverage", () => {
    for (const fixture of Object.values(historicalFixtures)) {
      const currentDuration =
        Date.parse(fixture.ranges.current.endExclusive) - Date.parse(fixture.ranges.current.start);
      const previousDuration =
        Date.parse(fixture.ranges.previous.endExclusive) -
        Date.parse(fixture.ranges.previous.start);
      expect(currentDuration).toBe(previousDuration);

      for (const rangeCode of ["current", "previous"] as const) {
        const range = fixture.ranges[rangeCode];
        const buckets = fixture.data[rangeCode].buckets;
        expect(buckets[0]?.start).toBe(range.start);
        expect(buckets.at(-1)?.endExclusive).toBe(range.endExclusive);
        for (const [index, bucket] of buckets.entries()) {
          if (index > 0) expect(bucket.start).toBe(buckets[index - 1]?.endExclusive);
        }
      }
    }
  });

  it("keeps every ESI distribution equal to its period encounters", () => {
    for (const fixture of Object.values(historicalFixtures)) {
      for (const rangeCode of ["current", "previous"] as const) {
        const series = fixture.data[rangeCode];
        const encounters = series.buckets.reduce((total, bucket) => total + bucket.arrivals, 0);
        const distribution = Object.values(series.esiDistribution ?? {}).reduce(
          (total, count) => total + count,
          0,
        );
        expect(distribution).toBe(encounters);
      }
    }
  });

  it("deep-freezes fixtures and contains aggregate data only", () => {
    expect(Object.isFrozen(historicalFixtures)).toBe(true);
    expect(Object.isFrozen(dayHistoricalFixture)).toBe(true);
    expect(Object.isFrozen(dayHistoricalFixture.data.current.buckets)).toBe(true);
    expect(Object.isFrozen(dayHistoricalFixture.data.current.buckets[0])).toBe(true);
    expect(JSON.stringify(historicalFixtures)).not.toMatch(/patient|name|mrn|DEMO-/i);
  });

  it("keeps historical fixtures outside the local-storage payload", () => {
    const stored = serializeDemoData({ patients: initialPatients, decisions: [] }, 1);

    expect(stored).not.toContain("historicalFixture");
    expect(stored).not.toContain("medpriority-history-");
    expect(stored).not.toContain("fixtureVersion");
  });

  it("accepts an omitted ESI distribution", () => {
    const fixture = structuredClone(dayHistoricalFixture) as MutableFixture;
    delete fixture.data.current.esiDistribution;

    expect(parseHistoricalFixture(fixture)).not.toBeNull();
  });

  it.each([
    [
      "invalid bucket date",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[0].start = "not-a-date";
      },
    ],
    [
      "inverted bucket",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[0].endExclusive = fixture.data.current.buckets[0].start;
      },
    ],
    [
      "negative aggregate",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[0].arrivals = -1;
      },
    ],
    [
      "unsafe aggregate",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[0].arrivals = Number.MAX_SAFE_INTEGER + 1;
      },
    ],
    [
      "critical total above arrivals",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[0].criticalCases =
          fixture.data.current.buckets[0].arrivals + 1;
      },
    ],
    [
      "wait total without observations",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[0].waitObservationCount = 0;
        fixture.data.current.buckets[0].waitMinutesTotal = 1;
      },
    ],
    [
      "bucket outside its range",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[0].start = "2026-08-30T23:00:00-07:00";
      },
    ],
    [
      "overlapping buckets",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[1].start = "2026-08-31T03:00:00-07:00";
      },
    ],
    [
      "gap between buckets",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[1].start = "2026-08-31T05:00:00-07:00";
      },
    ],
    [
      "incomplete range coverage",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets.pop();
      },
    ],
    [
      "incorrect bucket cadence",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets[0].endExclusive = "2026-08-31T03:00:00-07:00";
        fixture.data.current.buckets[1].start = "2026-08-31T03:00:00-07:00";
      },
    ],
    [
      "unordered buckets",
      (fixture: MutableFixture) => {
        fixture.data.current.buckets.reverse();
      },
    ],
    [
      "incoherent ESI total",
      (fixture: MutableFixture) => {
        if (fixture.data.current.esiDistribution) {
          fixture.data.current.esiDistribution.level5 += 1;
        }
      },
    ],
  ])("rejects %s", (_case, mutate) => {
    const fixture = structuredClone(dayHistoricalFixture) as MutableFixture;
    mutate(fixture);

    expect(parseHistoricalFixture(fixture)).toBeNull();
  });

  it.each([
    ["period granularity", (fixture: MutableFixture) => (fixture.bucketGranularity = "month")],
    [
      "period range",
      (fixture: MutableFixture) => {
        fixture.ranges.current.start = "2026-08-30T00:00:00-07:00";
      },
    ],
    [
      "local-midnight range boundary",
      (fixture: MutableFixture) => {
        fixture.ranges.current.start = "2026-08-31T01:00:00-07:00";
      },
    ],
  ])("rejects an incoherent %s", (_case, mutate) => {
    const fixture = structuredClone(dayHistoricalFixture) as MutableFixture;
    mutate(fixture);

    expect(parseHistoricalFixture(fixture)).toBeNull();
  });

  it("exports the expected bucket granularities", () => {
    expect(dayHistoricalFixture.bucketGranularity).toBe("fourHours");
    expect(weekHistoricalFixture.bucketGranularity).toBe("day");
    expect(monthHistoricalFixture.bucketGranularity).toBe("week");
    expect(ytdHistoricalFixture.bucketGranularity).toBe("month");
  });
});

type DeepMutable<Value> = Value extends readonly (infer Item)[]
  ? DeepMutable<Item>[]
  : Value extends object
    ? { -readonly [Key in keyof Value]: DeepMutable<Value[Key]> }
    : Value;

type MutableFixture = DeepMutable<typeof dayHistoricalFixture>;
