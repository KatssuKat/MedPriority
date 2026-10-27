import {
  type HistoricalFixture,
  type HistoricalPeriodCode,
  historicalFixtureSchemaVersion,
  historicalFixtureVersion,
  parseHistoricalFixture,
} from "./contracts";

const timeZone = "America/Los_Angeles";
const anchorDate = "2026-08-31";

function bucket(
  start: string,
  endExclusive: string,
  arrivals: number,
  discharges: number,
  criticalCases: number,
  waitMinutesTotal: number,
  waitObservationCount: number,
) {
  return {
    start,
    endExclusive,
    arrivals,
    discharges,
    criticalCases,
    waitMinutesTotal,
    waitObservationCount,
  };
}

function defineFixture(value: unknown): HistoricalFixture {
  const fixture = parseHistoricalFixture(value);
  if (!fixture) throw new Error("Invalid bundled historical fixture");
  return fixture;
}

export const dayHistoricalFixture = defineFixture({
  source: "historicalFixture",
  schemaVersion: historicalFixtureSchemaVersion,
  fixtureId: "medpriority-history-day",
  fixtureVersion: historicalFixtureVersion,
  isSynthetic: true,
  period: "day",
  bucketGranularity: "fourHours",
  timeZone,
  anchorDate,
  ranges: {
    current: {
      start: "2026-08-31T00:00:00-07:00",
      endExclusive: "2026-09-01T00:00:00-07:00",
    },
    previous: {
      start: "2026-08-30T00:00:00-07:00",
      endExclusive: "2026-08-31T00:00:00-07:00",
    },
  },
  data: {
    current: {
      buckets: [
        bucket("2026-08-31T00:00:00-07:00", "2026-08-31T04:00:00-07:00", 3, 2, 0, 38, 3),
        bucket("2026-08-31T04:00:00-07:00", "2026-08-31T08:00:00-07:00", 2, 2, 0, 20, 2),
        bucket("2026-08-31T08:00:00-07:00", "2026-08-31T12:00:00-07:00", 4, 3, 1, 62, 4),
        bucket("2026-08-31T12:00:00-07:00", "2026-08-31T16:00:00-07:00", 6, 5, 1, 105, 6),
        bucket("2026-08-31T16:00:00-07:00", "2026-08-31T20:00:00-07:00", 5, 4, 1, 96, 5),
        bucket("2026-08-31T20:00:00-07:00", "2026-09-01T00:00:00-07:00", 2, 3, 0, 31, 2),
      ],
      esiDistribution: { level1: 1, level2: 4, level3: 7, level4: 6, level5: 4 },
    },
    previous: {
      buckets: [
        bucket("2026-08-30T00:00:00-07:00", "2026-08-30T04:00:00-07:00", 2, 2, 0, 26, 2),
        bucket("2026-08-30T04:00:00-07:00", "2026-08-30T08:00:00-07:00", 2, 1, 0, 18, 2),
        bucket("2026-08-30T08:00:00-07:00", "2026-08-30T12:00:00-07:00", 3, 3, 1, 45, 3),
        bucket("2026-08-30T12:00:00-07:00", "2026-08-30T16:00:00-07:00", 5, 4, 1, 80, 5),
        bucket("2026-08-30T16:00:00-07:00", "2026-08-30T20:00:00-07:00", 4, 4, 1, 71, 4),
        bucket("2026-08-30T20:00:00-07:00", "2026-08-31T00:00:00-07:00", 3, 3, 0, 42, 3),
      ],
      esiDistribution: { level1: 1, level2: 3, level3: 6, level4: 5, level5: 4 },
    },
  },
});

export const weekHistoricalFixture = defineFixture({
  source: "historicalFixture",
  schemaVersion: historicalFixtureSchemaVersion,
  fixtureId: "medpriority-history-week",
  fixtureVersion: historicalFixtureVersion,
  isSynthetic: true,
  period: "week",
  bucketGranularity: "day",
  timeZone,
  anchorDate,
  ranges: {
    current: {
      start: "2026-08-25T00:00:00-07:00",
      endExclusive: "2026-09-01T00:00:00-07:00",
    },
    previous: {
      start: "2026-08-18T00:00:00-07:00",
      endExclusive: "2026-08-25T00:00:00-07:00",
    },
  },
  data: {
    current: {
      buckets: [
        bucket("2026-08-25T00:00:00-07:00", "2026-08-26T00:00:00-07:00", 18, 17, 2, 280, 17),
        bucket("2026-08-26T00:00:00-07:00", "2026-08-27T00:00:00-07:00", 21, 20, 3, 350, 20),
        bucket("2026-08-27T00:00:00-07:00", "2026-08-28T00:00:00-07:00", 19, 18, 2, 306, 18),
        bucket("2026-08-28T00:00:00-07:00", "2026-08-29T00:00:00-07:00", 24, 22, 4, 418, 23),
        bucket("2026-08-29T00:00:00-07:00", "2026-08-30T00:00:00-07:00", 27, 25, 4, 510, 26),
        bucket("2026-08-30T00:00:00-07:00", "2026-08-31T00:00:00-07:00", 22, 21, 3, 392, 21),
        bucket("2026-08-31T00:00:00-07:00", "2026-09-01T00:00:00-07:00", 20, 19, 3, 352, 20),
      ],
      esiDistribution: { level1: 6, level2: 25, level3: 52, level4: 43, level5: 25 },
    },
    previous: {
      buckets: [
        bucket("2026-08-18T00:00:00-07:00", "2026-08-19T00:00:00-07:00", 17, 16, 2, 250, 16),
        bucket("2026-08-19T00:00:00-07:00", "2026-08-20T00:00:00-07:00", 19, 18, 2, 292, 18),
        bucket("2026-08-20T00:00:00-07:00", "2026-08-21T00:00:00-07:00", 18, 17, 2, 272, 17),
        bucket("2026-08-21T00:00:00-07:00", "2026-08-22T00:00:00-07:00", 22, 21, 3, 360, 21),
        bucket("2026-08-22T00:00:00-07:00", "2026-08-23T00:00:00-07:00", 23, 21, 4, 405, 22),
        bucket("2026-08-23T00:00:00-07:00", "2026-08-24T00:00:00-07:00", 20, 19, 3, 326, 19),
        bucket("2026-08-24T00:00:00-07:00", "2026-08-25T00:00:00-07:00", 19, 18, 2, 300, 18),
      ],
      esiDistribution: { level1: 5, level2: 22, level3: 47, level4: 40, level5: 24 },
    },
  },
});

export const monthHistoricalFixture = defineFixture({
  source: "historicalFixture",
  schemaVersion: historicalFixtureSchemaVersion,
  fixtureId: "medpriority-history-month",
  fixtureVersion: historicalFixtureVersion,
  isSynthetic: true,
  period: "month",
  bucketGranularity: "week",
  timeZone,
  anchorDate,
  ranges: {
    current: {
      start: "2026-08-01T00:00:00-07:00",
      endExclusive: "2026-09-01T00:00:00-07:00",
    },
    previous: {
      start: "2026-07-01T00:00:00-07:00",
      endExclusive: "2026-08-01T00:00:00-07:00",
    },
  },
  data: {
    current: {
      buckets: [
        bucket("2026-08-01T00:00:00-07:00", "2026-08-08T00:00:00-07:00", 148, 142, 20, 2520, 141),
        bucket("2026-08-08T00:00:00-07:00", "2026-08-15T00:00:00-07:00", 156, 151, 22, 2804, 149),
        bucket("2026-08-15T00:00:00-07:00", "2026-08-22T00:00:00-07:00", 162, 157, 24, 3090, 155),
        bucket("2026-08-22T00:00:00-07:00", "2026-08-29T00:00:00-07:00", 171, 165, 26, 3444, 164),
        bucket("2026-08-29T00:00:00-07:00", "2026-09-01T00:00:00-07:00", 62, 60, 9, 1178, 59),
      ],
      esiDistribution: { level1: 24, level2: 116, level3: 238, level4: 202, level5: 119 },
    },
    previous: {
      buckets: [
        bucket("2026-07-01T00:00:00-07:00", "2026-07-08T00:00:00-07:00", 142, 138, 19, 2312, 136),
        bucket("2026-07-08T00:00:00-07:00", "2026-07-15T00:00:00-07:00", 151, 146, 21, 2610, 144),
        bucket("2026-07-15T00:00:00-07:00", "2026-07-22T00:00:00-07:00", 158, 153, 23, 2876, 151),
        bucket("2026-07-22T00:00:00-07:00", "2026-07-29T00:00:00-07:00", 164, 160, 24, 3150, 157),
        bucket("2026-07-29T00:00:00-07:00", "2026-08-01T00:00:00-07:00", 58, 56, 8, 1034, 55),
      ],
      esiDistribution: { level1: 21, level2: 108, level3: 229, level4: 196, level5: 119 },
    },
  },
});

export const ytdHistoricalFixture = defineFixture({
  source: "historicalFixture",
  schemaVersion: historicalFixtureSchemaVersion,
  fixtureId: "medpriority-history-ytd",
  fixtureVersion: historicalFixtureVersion,
  isSynthetic: true,
  period: "ytd",
  bucketGranularity: "month",
  timeZone,
  anchorDate,
  ranges: {
    current: {
      start: "2026-01-01T00:00:00-08:00",
      endExclusive: "2026-09-01T00:00:00-07:00",
    },
    previous: {
      start: "2025-01-01T00:00:00-08:00",
      endExclusive: "2025-09-01T00:00:00-07:00",
    },
  },
  data: {
    current: {
      buckets: [
        bucket("2026-01-01T00:00:00-08:00", "2026-02-01T00:00:00-08:00", 620, 602, 88, 11160, 590),
        bucket("2026-02-01T00:00:00-08:00", "2026-03-01T00:00:00-08:00", 588, 574, 81, 10206, 562),
        bucket("2026-03-01T00:00:00-08:00", "2026-04-01T00:00:00-07:00", 645, 627, 92, 11970, 618),
        bucket("2026-04-01T00:00:00-07:00", "2026-05-01T00:00:00-07:00", 671, 655, 96, 12768, 638),
        bucket("2026-05-01T00:00:00-07:00", "2026-06-01T00:00:00-07:00", 704, 686, 104, 14060, 670),
        bucket("2026-06-01T00:00:00-07:00", "2026-07-01T00:00:00-07:00", 692, 675, 101, 13572, 661),
        bucket("2026-07-01T00:00:00-07:00", "2026-08-01T00:00:00-07:00", 718, 701, 107, 14512, 686),
        bucket("2026-08-01T00:00:00-07:00", "2026-09-01T00:00:00-07:00", 699, 675, 101, 13036, 668),
      ],
      esiDistribution: { level1: 178, level2: 872, level3: 1814, level4: 1519, level5: 954 },
    },
    previous: {
      buckets: [
        bucket("2025-01-01T00:00:00-08:00", "2025-02-01T00:00:00-08:00", 596, 580, 83, 10172, 570),
        bucket("2025-02-01T00:00:00-08:00", "2025-03-01T00:00:00-08:00", 573, 558, 78, 9514, 548),
        bucket("2025-03-01T00:00:00-08:00", "2025-04-01T00:00:00-07:00", 622, 607, 87, 10864, 595),
        bucket("2025-04-01T00:00:00-07:00", "2025-05-01T00:00:00-07:00", 648, 632, 91, 11606, 620),
        bucket("2025-05-01T00:00:00-07:00", "2025-06-01T00:00:00-07:00", 681, 664, 98, 12630, 650),
        bucket("2025-06-01T00:00:00-07:00", "2025-07-01T00:00:00-07:00", 665, 649, 94, 11988, 636),
        bucket("2025-07-01T00:00:00-07:00", "2025-08-01T00:00:00-07:00", 694, 677, 101, 13020, 663),
        bucket("2025-08-01T00:00:00-07:00", "2025-09-01T00:00:00-07:00", 673, 657, 96, 12280, 644),
      ],
      esiDistribution: { level1: 166, level2: 831, level3: 1756, level4: 1470, level5: 929 },
    },
  },
});

export const historicalFixtures: Readonly<Record<HistoricalPeriodCode, HistoricalFixture>> =
  Object.freeze({
    day: dayHistoricalFixture,
    week: weekHistoricalFixture,
    month: monthHistoricalFixture,
    ytd: ytdHistoricalFixture,
  });
