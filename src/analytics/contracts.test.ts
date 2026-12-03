import { describe, expect, expectTypeOf, it } from "vitest";
import { initialPatients } from "@/demo/fixtures";
import { serializeDemoData } from "@/demo/repository";
import {
  type AnalyticsSource,
  type CurrentSnapshot,
  historicalFixtureSchemaVersion,
  historicalFixtureVersion,
  parseHistoricalFixture,
} from "./contracts";

function aggregateBucket(start: string, endExclusive: string, arrivals: number) {
  return {
    start,
    endExclusive,
    arrivals,
    discharges: arrivals,
    criticalCases: 0,
    waitMinutesTotal: arrivals * 10,
    waitObservationCount: arrivals,
  };
}

const validFixture = {
  source: "historicalFixture",
  schemaVersion: historicalFixtureSchemaVersion,
  fixtureId: "medpriority-history-day",
  fixtureVersion: historicalFixtureVersion,
  isSynthetic: true,
  period: "day",
  bucketGranularity: "fourHours",
  timeZone: "America/Los_Angeles",
  anchorDate: "2026-08-01",
  ranges: {
    current: {
      start: "2026-08-01T00:00:00-07:00",
      endExclusive: "2026-08-02T00:00:00-07:00",
    },
    previous: {
      start: "2026-07-31T00:00:00-07:00",
      endExclusive: "2026-08-01T00:00:00-07:00",
    },
  },
  data: {
    current: {
      buckets: [
        aggregateBucket("2026-08-01T00:00:00-07:00", "2026-08-01T04:00:00-07:00", 1),
        aggregateBucket("2026-08-01T04:00:00-07:00", "2026-08-01T08:00:00-07:00", 1),
        aggregateBucket("2026-08-01T08:00:00-07:00", "2026-08-01T12:00:00-07:00", 1),
        aggregateBucket("2026-08-01T12:00:00-07:00", "2026-08-01T16:00:00-07:00", 1),
        aggregateBucket("2026-08-01T16:00:00-07:00", "2026-08-01T20:00:00-07:00", 1),
        aggregateBucket("2026-08-01T20:00:00-07:00", "2026-08-02T00:00:00-07:00", 0),
      ],
      esiDistribution: { level1: 1, level2: 1, level3: 1, level4: 1, level5: 1 },
    },
    previous: {
      buckets: [
        aggregateBucket("2026-07-31T00:00:00-07:00", "2026-07-31T04:00:00-07:00", 1),
        aggregateBucket("2026-07-31T04:00:00-07:00", "2026-07-31T08:00:00-07:00", 1),
        aggregateBucket("2026-07-31T08:00:00-07:00", "2026-07-31T12:00:00-07:00", 1),
        aggregateBucket("2026-07-31T12:00:00-07:00", "2026-07-31T16:00:00-07:00", 1),
        aggregateBucket("2026-07-31T16:00:00-07:00", "2026-07-31T20:00:00-07:00", 0),
        aggregateBucket("2026-07-31T20:00:00-07:00", "2026-08-01T00:00:00-07:00", 0),
      ],
      esiDistribution: { level1: 0, level2: 1, level3: 1, level4: 1, level5: 1 },
    },
  },
} as const;

describe("analytics source contracts", () => {
  it("keeps current snapshots distinct from historical fixtures", () => {
    const snapshot: CurrentSnapshot = {
      source: "currentSnapshot",
      isSynthetic: true,
      patients: initialPatients,
      decisions: [],
    };
    const sources: AnalyticsSource[] = [snapshot, validFixture];

    expect(sources.map((source) => source.source)).toEqual([
      "currentSnapshot",
      "historicalFixture",
    ]);
    expectTypeOf<CurrentSnapshot>().not.toHaveProperty("period");
    expectTypeOf<CurrentSnapshot["series"]>().toEqualTypeOf<undefined>();
    expectTypeOf<CurrentSnapshot["trends"]>().toEqualTypeOf<undefined>();
    expectTypeOf<CurrentSnapshot["comparisons"]>().toEqualTypeOf<undefined>();
  });

  it("accepts a synthetic historical fixture with fixed provenance", () => {
    expect(parseHistoricalFixture(validFixture)).toEqual(validFixture);
  });

  it("keeps historical fixture versions independent from local storage", () => {
    const stored = JSON.parse(
      serializeDemoData({ patients: initialPatients, decisions: [] }, 1),
    ) as Record<string, unknown>;

    expect(stored).toHaveProperty("version");
    expect(stored).not.toHaveProperty("schemaVersion");
    expect(validFixture).toHaveProperty("fixtureVersion");
    expect(validFixture).not.toHaveProperty("version");
  });

  it.each([
    ["unknown schema version", { ...validFixture, schemaVersion: 2 }],
    ["unknown fixture version", { ...validFixture, fixtureVersion: 2 }],
    ["non-synthetic source", { ...validFixture, isSynthetic: false }],
    ["localized period code", { ...validFixture, period: "día" }],
    ["unknown time zone", { ...validFixture, timeZone: "Hospital/Local" }],
    ["ambiguous time zone abbreviation", { ...validFixture, timeZone: "PST" }],
    ["invalid anchor date", { ...validFixture, anchorDate: "2026-02-30" }],
    [
      "invalid UTC offset",
      {
        ...validFixture,
        ranges: {
          ...validFixture.ranges,
          current: { ...validFixture.ranges.current, start: "2026-08-01T00:00:00+99:99" },
        },
      },
    ],
    ["mismatched fixture ID", { ...validFixture, fixtureId: "medpriority-history-week" }],
    ["localized display name", { ...validFixture, name: "Resumen diario" }],
    [
      "inverted current range",
      {
        ...validFixture,
        ranges: {
          ...validFixture.ranges,
          current: {
            start: validFixture.ranges.current.endExclusive,
            endExclusive: validFixture.ranges.current.start,
          },
        },
      },
    ],
    [
      "overlapping ranges",
      {
        ...validFixture,
        ranges: {
          ...validFixture.ranges,
          previous: {
            ...validFixture.ranges.previous,
            endExclusive: "2026-08-01T01:00:00-07:00",
          },
        },
      },
    ],
    ["anchor outside current range", { ...validFixture, anchorDate: "2026-07-31" }],
  ])("rejects %s", (_case, fixture) => {
    expect(parseHistoricalFixture(fixture)).toBeNull();
  });
});
