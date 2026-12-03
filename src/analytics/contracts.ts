import { z } from "zod";
import type { DemoDecision, DemoPatient } from "@/demo/domain";

export const historicalPeriodCodes = ["day", "week", "month", "ytd"] as const;
export const historicalBucketGranularityCodes = ["fourHours", "day", "week", "month"] as const;
export const historicalFixtureSchemaVersion = 1 as const;
export const historicalFixtureVersion = 1 as const;

export type HistoricalPeriodCode = (typeof historicalPeriodCodes)[number];
export type HistoricalBucketGranularityCode = (typeof historicalBucketGranularityCodes)[number];

export type CurrentSnapshot = {
  source: "currentSnapshot";
  isSynthetic: true;
  patients: readonly DemoPatient[];
  decisions: readonly DemoDecision[];
  series?: never;
  trends?: never;
  comparisons?: never;
  historicalRanges?: never;
};

const timestampSchema = z
  .string()
  .datetime({ offset: true })
  .refine((value) => !Number.isNaN(Date.parse(value)), "Invalid ISO timestamp or UTC offset");
const calendarDateSchema = z.string().date();

const exactRangeSchema = z
  .object({
    start: timestampSchema,
    endExclusive: timestampSchema,
  })
  .strict()
  .superRefine((range, context) => {
    if (Date.parse(range.start) >= Date.parse(range.endExclusive)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Range start must be before its exclusive end",
        path: ["endExclusive"],
      });
    }
  });

const aggregateCountSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const maximumSafeAggregate = BigInt(Number.MAX_SAFE_INTEGER);
const expectedGranularity = {
  day: "fourHours",
  week: "day",
  month: "week",
  ytd: "month",
} as const;

const historicalBucketSchema = z
  .object({
    start: timestampSchema,
    endExclusive: timestampSchema,
    arrivals: aggregateCountSchema,
    discharges: aggregateCountSchema,
    criticalCases: aggregateCountSchema,
    waitMinutesTotal: aggregateCountSchema,
    waitObservationCount: aggregateCountSchema,
  })
  .strict()
  .superRefine((bucket, context) => {
    if (Date.parse(bucket.start) >= Date.parse(bucket.endExclusive)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Bucket start must be before its exclusive end",
        path: ["endExclusive"],
      });
    }
    if (bucket.criticalCases > bucket.arrivals) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Critical cases cannot exceed arrivals",
        path: ["criticalCases"],
      });
    }
    if (bucket.waitObservationCount > bucket.arrivals) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Wait observations cannot exceed arrivals",
        path: ["waitObservationCount"],
      });
    }
    if (bucket.waitObservationCount === 0 && bucket.waitMinutesTotal !== 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Wait total must be zero without observations",
        path: ["waitMinutesTotal"],
      });
    }
  });

const esiDistributionSchema = z
  .object({
    level1: aggregateCountSchema,
    level2: aggregateCountSchema,
    level3: aggregateCountSchema,
    level4: aggregateCountSchema,
    level5: aggregateCountSchema,
  })
  .strict();

const historicalSeriesSchema = z
  .object({
    buckets: z.array(historicalBucketSchema).min(1),
    esiDistribution: esiDistributionSchema.optional(),
  })
  .strict();

const historicalFixtureSchema = z
  .object({
    source: z.literal("historicalFixture"),
    schemaVersion: z.literal(historicalFixtureSchemaVersion),
    fixtureId: z.string().regex(/^medpriority-history-(day|week|month|ytd)$/),
    fixtureVersion: z.literal(historicalFixtureVersion),
    isSynthetic: z.literal(true),
    period: z.enum(historicalPeriodCodes),
    bucketGranularity: z.enum(historicalBucketGranularityCodes),
    timeZone: z.string().refine(isIanaTimeZone, "Unknown IANA time zone"),
    anchorDate: calendarDateSchema,
    ranges: z
      .object({
        current: exactRangeSchema,
        previous: exactRangeSchema,
      })
      .strict(),
    data: z
      .object({
        current: historicalSeriesSchema,
        previous: historicalSeriesSchema,
      })
      .strict(),
  })
  .strict()
  .superRefine((fixture, context) => {
    if (fixture.fixtureId !== `medpriority-history-${fixture.period}`) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Fixture ID must match its period code",
        path: ["fixtureId"],
      });
    }

    if (fixture.bucketGranularity !== expectedGranularity[fixture.period]) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Bucket granularity must match the historical period",
        path: ["bucketGranularity"],
      });
    }

    if (
      Date.parse(fixture.ranges.previous.endExclusive) > Date.parse(fixture.ranges.current.start)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Previous and current ranges must not overlap",
        path: ["ranges", "previous", "endExclusive"],
      });
    }

    const currentEnd = Date.parse(fixture.ranges.current.endExclusive);
    if (
      isIanaTimeZone(fixture.timeZone) &&
      !Number.isNaN(currentEnd) &&
      dateInTimeZone(new Date(currentEnd - 1), fixture.timeZone) !== fixture.anchorDate
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Anchor date must be the final local date in the current range",
        path: ["anchorDate"],
      });
    }

    if (
      isIanaTimeZone(fixture.timeZone) &&
      calendarDateSchema.safeParse(fixture.anchorDate).success
    ) {
      const expectedRanges = expectedRangeDates(fixture.period, fixture.anchorDate);
      for (const rangeCode of ["current", "previous"] as const) {
        const range = fixture.ranges[rangeCode];
        const start = localDateTime(range.start, fixture.timeZone);
        const end = localDateTime(range.endExclusive, fixture.timeZone);
        if (
          !start ||
          !end ||
          !start.isMidnight ||
          !end.isMidnight ||
          start.date !== expectedRanges[rangeCode].start ||
          end.date !== expectedRanges[rangeCode].endExclusive
        ) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Range must match its period, anchor date, and time zone",
            path: ["ranges", rangeCode],
          });
        }
      }
    }

    for (const rangeCode of ["current", "previous"] as const) {
      const range = fixture.ranges[rangeCode];
      const series = fixture.data[rangeCode];
      const rangeStart = Date.parse(range.start);
      const rangeEnd = Date.parse(range.endExclusive);
      let priorBucketEnd: string | null = null;

      for (const [index, bucket] of series.buckets.entries()) {
        const bucketStart = Date.parse(bucket.start);
        const bucketEnd = Date.parse(bucket.endExclusive);
        const bucketPath = ["data", rangeCode, "buckets", index];

        if (bucketStart < rangeStart || bucketEnd > rangeEnd) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Bucket must be contained by its declared range",
            path: bucketPath,
          });
        }
        if (priorBucketEnd !== null && bucket.start !== priorBucketEnd) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Buckets must be ordered, contiguous, and must not overlap",
            path: [...bucketPath, "start"],
          });
        }
        if (
          isIanaTimeZone(fixture.timeZone) &&
          !bucketMatchesGranularity(
            bucket,
            fixture.bucketGranularity,
            range.endExclusive,
            fixture.timeZone,
          )
        ) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Bucket duration must match its declared granularity",
            path: bucketPath,
          });
        }
        priorBucketEnd = bucket.endExclusive;
      }

      if (
        series.buckets[0]?.start !== range.start ||
        series.buckets.at(-1)?.endExclusive !== range.endExclusive
      ) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Buckets must cover their complete declared range",
          path: ["data", rangeCode, "buckets"],
        });
      }

      for (const aggregate of [
        "arrivals",
        "discharges",
        "criticalCases",
        "waitMinutesTotal",
        "waitObservationCount",
      ] as const) {
        const values = series.buckets.map((bucket) => bucket[aggregate]);
        if (
          values.every((value) => Number.isSafeInteger(value) && value >= 0) &&
          values.reduce((sum, value) => sum + BigInt(value), 0n) > maximumSafeAggregate
        ) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Aggregate period total exceeds the safe integer range",
            path: ["data", rangeCode, "buckets"],
          });
        }
      }

      if (series.esiDistribution) {
        const arrivals = series.buckets.map((bucket) => bucket.arrivals);
        const distribution = Object.values(series.esiDistribution);
        const hasSafeCounts = [...arrivals, ...distribution].every(
          (value) => Number.isSafeInteger(value) && value >= 0,
        );
        const encounterCount = hasSafeCounts
          ? arrivals.reduce((total, count) => total + BigInt(count), 0n)
          : null;
        const distributionCount = hasSafeCounts
          ? distribution.reduce((total, count) => total + BigInt(count), 0n)
          : null;
        if (hasSafeCounts && distributionCount !== encounterCount) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: "ESI distribution must equal the period encounter count",
            path: ["data", rangeCode, "esiDistribution"],
          });
        }
      }
    }
  });

type ParsedHistoricalFixture = z.infer<typeof historicalFixtureSchema>;
type DeepReadonly<Value> = Value extends readonly (infer Item)[]
  ? readonly DeepReadonly<Item>[]
  : Value extends object
    ? { readonly [Key in keyof Value]: DeepReadonly<Value[Key]> }
    : Value;

export type HistoricalFixture = DeepReadonly<ParsedHistoricalFixture>;
export type AnalyticsSource = CurrentSnapshot | HistoricalFixture;

export function parseHistoricalFixture(value: unknown): HistoricalFixture | null {
  const result = historicalFixtureSchema.safeParse(value);
  return result.success ? deepFreeze(result.data) : null;
}

function isIanaTimeZone(value: string) {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone === value;
  } catch {
    return false;
  }
}

function dateInTimeZone(value: Date, timeZone: string) {
  return localDateTime(value.toISOString(), timeZone)?.date;
}

function localDateTime(value: string, timeZone: string) {
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    calendar: "gregory",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((candidate) => candidate.type === type)?.value;

  return {
    date: `${part("year")}-${part("month")}-${part("day")}`,
    isMidnight: part("hour") === "00" && part("minute") === "00" && part("second") === "00",
  };
}

function expectedRangeDates(period: HistoricalPeriodCode, anchorDate: string) {
  const currentEnd = shiftDate(anchorDate, 1);
  if (period === "day") {
    return {
      current: { start: anchorDate, endExclusive: currentEnd },
      previous: { start: shiftDate(anchorDate, -1), endExclusive: anchorDate },
    };
  }
  if (period === "week") {
    const currentStart = shiftDate(anchorDate, -6);
    return {
      current: { start: currentStart, endExclusive: currentEnd },
      previous: { start: shiftDate(anchorDate, -13), endExclusive: currentStart },
    };
  }
  if (period === "month") {
    const currentStart = `${anchorDate.slice(0, 7)}-01`;
    const previousStart = shiftMonth(currentStart, -1);
    return {
      current: { start: currentStart, endExclusive: shiftMonth(currentStart, 1) },
      previous: { start: previousStart, endExclusive: currentStart },
    };
  }

  const anchorYear = Number(anchorDate.slice(0, 4));
  const previousAnchor = dateInYear(anchorDate, anchorYear - 1);
  return {
    current: { start: `${anchorYear}-01-01`, endExclusive: currentEnd },
    previous: {
      start: `${anchorYear - 1}-01-01`,
      endExclusive: shiftDate(previousAnchor, 1),
    },
  };
}

function bucketMatchesGranularity(
  bucket: { start: string; endExclusive: string },
  granularity: HistoricalBucketGranularityCode,
  rangeEndExclusive: string,
  timeZone: string,
) {
  if (granularity === "fourHours") {
    return Date.parse(bucket.endExclusive) - Date.parse(bucket.start) === 4 * 60 * 60 * 1000;
  }

  const start = localDateTime(bucket.start, timeZone);
  const end = localDateTime(bucket.endExclusive, timeZone);
  const rangeEnd = localDateTime(rangeEndExclusive, timeZone);
  if (!start || !end || !rangeEnd || !start.isMidnight || !end.isMidnight) return false;

  const expectedEnd =
    granularity === "day"
      ? shiftDate(start.date, 1)
      : granularity === "week"
        ? shiftDate(start.date, 7)
        : shiftMonth(start.date, 1);
  if (expectedEnd < rangeEnd.date) return end.date === expectedEnd;
  return end.date === rangeEnd.date;
}

function shiftDate(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function shiftMonth(value: string, months: number) {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  return new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
}

function dateInYear(value: string, year: number) {
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const finalDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1, Math.min(day, finalDay))).toISOString().slice(0, 10);
}

function deepFreeze<Value>(value: Value): DeepReadonly<Value> {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value as DeepReadonly<Value>;
}
