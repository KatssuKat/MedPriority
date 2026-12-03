import type { DemoDecision, DemoPatient, ZoneCode } from "@/demo/domain";
import type { CurrentSnapshot, HistoricalFixture } from "./contracts";

export const zoneCapacities: Readonly<Record<ZoneCode, number>> = {
  resuscitation: 4,
  trauma: 20,
  pediatrics: 8,
};

const esiLevels = [1, 2, 3, 4, 5] as const;
const zoneCodes = ["resuscitation", "trauma", "pediatrics"] as const;

export type TrendDirection = "up" | "down" | "flat";
export type TrendImpact = "positive" | "negative" | "neutral";

export function createCurrentSnapshot(
  patients: readonly DemoPatient[],
  decisions: readonly DemoDecision[] = [],
): CurrentSnapshot {
  return {
    source: "currentSnapshot",
    isSynthetic: true,
    patients,
    decisions,
  };
}

export function selectSnapshotMetrics(
  snapshot: CurrentSnapshot,
  capacityZone: "all" | ZoneCode = "all",
) {
  const patients = snapshot.patients.filter(
    (patient) => capacityZone === "all" || patient.zone === capacityZone,
  );
  const waits = patients.flatMap((patient) =>
    patient.waitMinutes === null ? [] : patient.waitMinutes,
  );
  const totalCapacity =
    capacityZone === "all"
      ? zoneCodes.reduce((total, zone) => total + zoneCapacities[zone], 0)
      : zoneCapacities[capacityZone];
  const presentCount = patients.length;

  return {
    source: snapshot.source,
    isSynthetic: snapshot.isSynthetic,
    presentCount,
    criticalCount: patients.filter((patient) => patient.status === "critical").length,
    activeAlertCount: countActiveAlerts(patients, snapshot.decisions),
    averageWaitMinutes:
      waits.length === 0 ? null : waits.reduce((total, wait) => total + wait, 0) / waits.length,
    waitObservationCount: waits.length,
    totalCapacity,
    availableCapacity: Math.max(totalCapacity - presentCount, 0),
    overCapacity: Math.max(presentCount - totalCapacity, 0),
    saturation: totalCapacity === 0 ? 0 : presentCount / totalCapacity,
    esiDistribution: esiLevels.map((level) => {
      const count = patients.filter((patient) => patient.level === level).length;
      return {
        level,
        count,
        proportion: presentCount === 0 ? 0 : count / presentCount,
      };
    }),
    zoneOccupancy: zoneCodes.map((zone) => {
      const capacity = zoneCapacities[zone];
      const count = snapshot.patients.filter((patient) => patient.zone === zone).length;
      return {
        zone,
        count,
        capacity,
        availableCapacity: Math.max(capacity - count, 0),
        overCapacity: Math.max(count - capacity, 0),
        saturation: capacity === 0 ? 0 : count / capacity,
      };
    }),
  };
}

export function selectHistoricalMetrics(fixture: HistoricalFixture) {
  const current = aggregateHistoricalSeries(fixture.data.current);
  const previous = aggregateHistoricalSeries(fixture.data.previous);

  return {
    source: fixture.source,
    isSynthetic: fixture.isSynthetic,
    fixtureId: fixture.fixtureId,
    fixtureVersion: fixture.fixtureVersion,
    schemaVersion: fixture.schemaVersion,
    period: fixture.period,
    bucketGranularity: fixture.bucketGranularity,
    timeZone: fixture.timeZone,
    anchorDate: fixture.anchorDate,
    ranges: fixture.ranges,
    totals: { current, previous },
    series: {
      current: fixture.data.current.buckets.map(selectHistoricalBucket),
      previous: fixture.data.previous.buckets.map(selectHistoricalBucket),
    },
    comparisons: {
      arrivals: compareMetric(current.arrivals, previous.arrivals, "neutral"),
      discharges: compareMetric(current.discharges, previous.discharges, "higherIsPositive"),
      criticalCases: compareMetric(
        current.criticalCases,
        previous.criticalCases,
        "higherIsNegative",
      ),
      averageWaitMinutes: compareMetric(
        current.averageWaitMinutes,
        previous.averageWaitMinutes,
        "higherIsNegative",
      ),
    },
  };
}

function countActiveAlerts(patients: readonly DemoPatient[], decisions: readonly DemoDecision[]) {
  return patients.filter(
    (patient) =>
      patient.episode.alertCode !== null &&
      !decisions.some(
        (decision) =>
          decision.type === "acknowledgeAlert" && decision.episodeId === patient.episode.id,
      ),
  ).length;
}

function selectHistoricalBucket(bucket: HistoricalFixture["data"]["current"]["buckets"][number]) {
  return {
    ...bucket,
    averageWaitMinutes:
      bucket.waitObservationCount === 0
        ? null
        : bucket.waitMinutesTotal / bucket.waitObservationCount,
  };
}

function aggregateHistoricalSeries(series: HistoricalFixture["data"]["current"]) {
  const totals = series.buckets.reduce(
    (result, bucket) => ({
      arrivals: result.arrivals + bucket.arrivals,
      discharges: result.discharges + bucket.discharges,
      criticalCases: result.criticalCases + bucket.criticalCases,
      waitMinutesTotal: result.waitMinutesTotal + bucket.waitMinutesTotal,
      waitObservationCount: result.waitObservationCount + bucket.waitObservationCount,
    }),
    {
      arrivals: 0,
      discharges: 0,
      criticalCases: 0,
      waitMinutesTotal: 0,
      waitObservationCount: 0,
    },
  );

  return {
    ...totals,
    averageWaitMinutes:
      totals.waitObservationCount === 0
        ? null
        : totals.waitMinutesTotal / totals.waitObservationCount,
    esiDistribution: series.esiDistribution
      ? esiLevels.map((level) => ({
          level,
          count: series.esiDistribution?.[`level${level}` as const] ?? 0,
        }))
      : null,
  };
}

function compareMetric(
  current: number | null,
  previous: number | null,
  impactRule: "higherIsPositive" | "higherIsNegative" | "neutral",
) {
  if (current === null || previous === null) {
    return {
      current,
      previous,
      difference: null,
      relativeChange: null,
      direction: "flat" as const,
      impact: "neutral" as const,
      comparable: false,
    };
  }

  const difference = current - previous;
  const direction: TrendDirection = difference > 0 ? "up" : difference < 0 ? "down" : "flat";
  const impact: TrendImpact =
    direction === "flat" || impactRule === "neutral"
      ? "neutral"
      : (direction === "up") === (impactRule === "higherIsPositive")
        ? "positive"
        : "negative";

  return {
    current,
    previous,
    difference,
    relativeChange: previous === 0 ? (current === 0 ? 0 : null) : difference / previous,
    direction,
    impact,
    comparable: true,
  };
}
