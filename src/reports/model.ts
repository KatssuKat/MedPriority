import type { CurrentSnapshot, HistoricalFixture } from "@/analytics/contracts";
import { selectHistoricalMetrics, selectSnapshotMetrics } from "@/analytics/selectors";
import type { Locale } from "@/i18n/config";
import {
  formatDate,
  formatDateTime,
  formatMinutes,
  formatNumber,
  formatPercent,
} from "@/i18n/format";
import { resources } from "@/i18n/resources";

export const reportModelVersion = 1 as const;

export type ReportUnitCode = "count" | "minutes" | "percent" | "timestamp" | "text" | "version";

export type ReportValue = string | number | null;

export type ReportDatum = {
  readonly code: string;
  readonly label: string;
  readonly value: ReportValue;
  readonly displayValue: string;
  readonly unit: ReportUnitCode;
  readonly unitLabel: string;
};

export type ReportColumn = {
  readonly code: string;
  readonly label: string;
  readonly unit: ReportUnitCode;
  readonly unitLabel: string;
};

export type ReportCell = {
  readonly columnCode: string;
  readonly value: ReportValue;
  readonly displayValue: string;
  readonly unit: ReportUnitCode;
  readonly unitLabel: string;
};

export type ReportRow = {
  readonly code: string;
  readonly cells: readonly ReportCell[];
};

export type ReportSection = {
  readonly code: string;
  readonly title: string;
  readonly columns: readonly ReportColumn[];
  readonly rows: readonly ReportRow[];
};

type SnapshotReportProvenance = {
  readonly source: "currentSnapshot";
  readonly isSynthetic: true;
  readonly captureMode: "downloadRequest";
  readonly details: readonly ReportDatum[];
};

type HistoricalReportProvenance = {
  readonly source: "historicalFixture";
  readonly isSynthetic: true;
  readonly fixtureId: string;
  readonly fixtureVersion: number;
  readonly schemaVersion: number;
  readonly details: readonly ReportDatum[];
};

export type ReportModel = {
  readonly modelVersion: typeof reportModelVersion;
  readonly kind: "snapshot" | "historical";
  readonly isSynthetic: true;
  readonly locale: Locale;
  readonly title: string;
  readonly demoWarning: string;
  readonly generation: {
    readonly generatedAt: string;
    readonly displayValue: string;
    readonly timeZone: "UTC";
    readonly label: string;
    readonly note: string;
  };
  readonly provenance: SnapshotReportProvenance | HistoricalReportProvenance;
  readonly summary: {
    readonly title: string;
    readonly metrics: readonly ReportDatum[];
  };
  readonly sections: readonly ReportSection[];
};

type ReportLabels = (typeof resources)[Locale]["reports"];
type CommonLabels = (typeof resources)[Locale]["common"];
type HistoricalMetrics = ReturnType<typeof selectHistoricalMetrics>;
type HistoricalComparison =
  HistoricalMetrics["comparisons"][keyof HistoricalMetrics["comparisons"]];

export function buildSnapshotReport(
  snapshot: CurrentSnapshot,
  locale: Locale,
  generatedAt: string,
): ReportModel {
  assertSyntheticSource(snapshot, "currentSnapshot");
  const labels = reportLabels(locale);
  const common = resources[locale].common;
  const metrics = selectSnapshotMetrics(snapshot);

  return deepFreeze({
    modelVersion: reportModelVersion,
    kind: "snapshot",
    isSynthetic: true,
    locale,
    title: labels.titles.snapshot,
    demoWarning: labels.demoWarning,
    generation: createGeneration(generatedAt, locale, labels),
    provenance: {
      source: "currentSnapshot",
      isSynthetic: true,
      captureMode: "downloadRequest",
      details: [
        datum(
          labels,
          "source",
          labels.fields.source,
          snapshot.source,
          labels.sources.currentSnapshot,
          "text",
        ),
        datum(
          labels,
          "captureMode",
          labels.fields.captureMode,
          "downloadRequest",
          labels.captureModes.downloadRequest,
          "text",
        ),
        datum(
          labels,
          "reportModelVersion",
          labels.fields.reportModelVersion,
          reportModelVersion,
          formatNumber(reportModelVersion, locale),
          "version",
        ),
      ],
    },
    summary: {
      title: labels.summaryTitle,
      metrics: [
        datum(
          labels,
          "patientsPresent",
          labels.metrics.patientsPresent,
          metrics.presentCount,
          formatNumber(metrics.presentCount, locale),
          "count",
        ),
        datum(
          labels,
          "criticalPresent",
          labels.metrics.criticalPresent,
          metrics.criticalCount,
          formatNumber(metrics.criticalCount, locale),
          "count",
        ),
        datum(
          labels,
          "activeAlerts",
          labels.metrics.activeAlerts,
          metrics.activeAlertCount,
          formatNumber(metrics.activeAlertCount, locale),
          "count",
        ),
        datum(
          labels,
          "averageWaitMinutes",
          labels.metrics.averageWait,
          metrics.averageWaitMinutes,
          displayMinutes(metrics.averageWaitMinutes, locale, labels),
          "minutes",
        ),
        datum(
          labels,
          "totalCapacity",
          labels.metrics.totalCapacity,
          metrics.totalCapacity,
          formatNumber(metrics.totalCapacity, locale),
          "count",
        ),
        datum(
          labels,
          "saturation",
          labels.metrics.saturation,
          metrics.saturation,
          formatPercent(metrics.saturation, locale),
          "percent",
        ),
      ],
    },
    sections: [
      snapshotEsiSection(metrics.esiDistribution, locale, labels, common),
      snapshotZoneSection(metrics.zoneOccupancy, locale, labels, common),
    ],
  });
}

export function buildHistoricalReport(
  fixture: HistoricalFixture,
  locale: Locale,
  generatedAt: string,
): ReportModel {
  assertSyntheticSource(fixture, "historicalFixture");
  const labels = reportLabels(locale);
  const common = resources[locale].common;
  const metrics = selectHistoricalMetrics(fixture);

  return deepFreeze({
    modelVersion: reportModelVersion,
    kind: "historical",
    isSynthetic: true,
    locale,
    title: labels.titles.historical,
    demoWarning: labels.demoWarning,
    generation: createGeneration(generatedAt, locale, labels),
    provenance: {
      source: "historicalFixture",
      isSynthetic: true,
      fixtureId: fixture.fixtureId,
      fixtureVersion: fixture.fixtureVersion,
      schemaVersion: fixture.schemaVersion,
      details: historicalProvenance(metrics, locale, labels),
    },
    summary: {
      title: labels.summaryTitle,
      metrics: [
        datum(
          labels,
          "arrivals",
          labels.metrics.arrivals,
          metrics.totals.current.arrivals,
          formatNumber(metrics.totals.current.arrivals, locale),
          "count",
        ),
        datum(
          labels,
          "discharges",
          labels.metrics.discharges,
          metrics.totals.current.discharges,
          formatNumber(metrics.totals.current.discharges, locale),
          "count",
        ),
        datum(
          labels,
          "criticalCases",
          labels.metrics.criticalCases,
          metrics.totals.current.criticalCases,
          formatNumber(metrics.totals.current.criticalCases, locale),
          "count",
        ),
        datum(
          labels,
          "averageWaitMinutes",
          labels.metrics.averageWait,
          metrics.totals.current.averageWaitMinutes,
          displayMinutes(metrics.totals.current.averageWaitMinutes, locale, labels),
          "minutes",
        ),
      ],
    },
    sections: [
      historicalSeriesSection(metrics, locale, labels),
      historicalEsiSection(metrics, locale, labels, common),
      historicalComparisonSection(metrics, locale, labels),
    ],
  });
}

function snapshotEsiSection(
  distribution: ReturnType<typeof selectSnapshotMetrics>["esiDistribution"],
  locale: Locale,
  labels: ReportLabels,
  common: CommonLabels,
): ReportSection {
  return {
    code: "snapshotEsiDistribution",
    title: labels.sections.snapshotEsi,
    columns: [
      column(labels, "esiLevel", labels.columns.esiLevel, "text"),
      column(labels, "count", labels.columns.count, "count"),
      column(labels, "proportion", labels.columns.proportion, "percent"),
    ],
    rows: distribution.map((entry) => ({
      code: `esi-${entry.level}`,
      cells: [
        cell(
          labels,
          "esiLevel",
          entry.level,
          `ESI ${entry.level} · ${common.esi[entry.level]}`,
          "text",
        ),
        cell(labels, "count", entry.count, formatNumber(entry.count, locale), "count"),
        cell(
          labels,
          "proportion",
          entry.proportion,
          formatPercent(entry.proportion, locale),
          "percent",
        ),
      ],
    })),
  };
}

function snapshotZoneSection(
  occupancy: ReturnType<typeof selectSnapshotMetrics>["zoneOccupancy"],
  locale: Locale,
  labels: ReportLabels,
  common: CommonLabels,
): ReportSection {
  return {
    code: "snapshotZoneOccupancy",
    title: labels.sections.snapshotZones,
    columns: [
      column(labels, "zone", labels.columns.zone, "text"),
      column(labels, "count", labels.columns.count, "count"),
      column(labels, "capacity", labels.columns.capacity, "count"),
      column(labels, "saturation", labels.columns.saturation, "percent"),
      column(labels, "overCapacity", labels.columns.overCapacity, "count"),
    ],
    rows: occupancy.map((entry) => ({
      code: `zone-${entry.zone}`,
      cells: [
        cell(labels, "zone", entry.zone, common.zones[entry.zone], "text"),
        cell(labels, "count", entry.count, formatNumber(entry.count, locale), "count"),
        cell(labels, "capacity", entry.capacity, formatNumber(entry.capacity, locale), "count"),
        cell(
          labels,
          "saturation",
          entry.saturation,
          formatPercent(entry.saturation, locale),
          "percent",
        ),
        cell(
          labels,
          "overCapacity",
          entry.overCapacity,
          formatNumber(entry.overCapacity, locale),
          "count",
        ),
      ],
    })),
  };
}

function historicalProvenance(
  metrics: HistoricalMetrics,
  locale: Locale,
  labels: ReportLabels,
): ReportDatum[] {
  return [
    datum(
      labels,
      "source",
      labels.fields.source,
      metrics.source,
      labels.sources.historicalFixture,
      "text",
    ),
    datum(
      labels,
      "reportModelVersion",
      labels.fields.reportModelVersion,
      reportModelVersion,
      formatNumber(reportModelVersion, locale),
      "version",
    ),
    datum(
      labels,
      "fixtureId",
      labels.fields.fixtureId,
      metrics.fixtureId,
      metrics.fixtureId,
      "text",
    ),
    datum(
      labels,
      "fixtureVersion",
      labels.fields.fixtureVersion,
      metrics.fixtureVersion,
      formatNumber(metrics.fixtureVersion, locale),
      "version",
    ),
    datum(
      labels,
      "schemaVersion",
      labels.fields.schemaVersion,
      metrics.schemaVersion,
      formatNumber(metrics.schemaVersion, locale),
      "version",
    ),
    datum(
      labels,
      "period",
      labels.fields.period,
      metrics.period,
      labels.periods[metrics.period],
      "text",
    ),
    datum(
      labels,
      "granularity",
      labels.fields.granularity,
      metrics.bucketGranularity,
      labels.granularities[metrics.bucketGranularity],
      "text",
    ),
    datum(labels, "timeZone", labels.fields.timeZone, metrics.timeZone, metrics.timeZone, "text"),
    datum(
      labels,
      "anchorDate",
      labels.fields.anchorDate,
      metrics.anchorDate,
      formatCalendarDate(metrics.anchorDate, locale),
      "timestamp",
    ),
    datum(
      labels,
      "rangeStart",
      labels.fields.rangeStart,
      metrics.ranges.current.start,
      formatDateTime(metrics.ranges.current.start, locale, metrics.timeZone),
      "timestamp",
    ),
    datum(
      labels,
      "rangeEndExclusive",
      labels.fields.rangeEnd,
      metrics.ranges.current.endExclusive,
      formatDateTime(metrics.ranges.current.endExclusive, locale, metrics.timeZone),
      "timestamp",
    ),
  ];
}

function historicalSeriesSection(
  metrics: HistoricalMetrics,
  locale: Locale,
  labels: ReportLabels,
): ReportSection {
  return {
    code: "historicalSeries",
    title: labels.sections.historicalSeries,
    columns: [
      column(labels, "start", labels.columns.start, "timestamp"),
      column(labels, "endExclusive", labels.columns.endExclusive, "timestamp"),
      column(labels, "arrivals", labels.columns.arrivals, "count"),
      column(labels, "discharges", labels.columns.discharges, "count"),
      column(labels, "criticalCases", labels.columns.criticalCases, "count"),
      column(labels, "averageWaitMinutes", labels.columns.averageWait, "minutes"),
      column(labels, "waitObservationCount", labels.columns.waitObservations, "count"),
    ],
    rows: metrics.series.current.map((bucket, index) => ({
      code: `bucket-${index + 1}`,
      cells: [
        cell(
          labels,
          "start",
          bucket.start,
          formatDateTime(bucket.start, locale, metrics.timeZone),
          "timestamp",
        ),
        cell(
          labels,
          "endExclusive",
          bucket.endExclusive,
          formatDateTime(bucket.endExclusive, locale, metrics.timeZone),
          "timestamp",
        ),
        cell(labels, "arrivals", bucket.arrivals, formatNumber(bucket.arrivals, locale), "count"),
        cell(
          labels,
          "discharges",
          bucket.discharges,
          formatNumber(bucket.discharges, locale),
          "count",
        ),
        cell(
          labels,
          "criticalCases",
          bucket.criticalCases,
          formatNumber(bucket.criticalCases, locale),
          "count",
        ),
        cell(
          labels,
          "averageWaitMinutes",
          bucket.averageWaitMinutes,
          displayMinutes(bucket.averageWaitMinutes, locale, labels),
          "minutes",
        ),
        cell(
          labels,
          "waitObservationCount",
          bucket.waitObservationCount,
          formatNumber(bucket.waitObservationCount, locale),
          "count",
        ),
      ],
    })),
  };
}

function historicalEsiSection(
  metrics: HistoricalMetrics,
  locale: Locale,
  labels: ReportLabels,
  common: CommonLabels,
): ReportSection {
  const distribution = metrics.totals.current.esiDistribution ?? [];
  const total = distribution.reduce((sum, entry) => sum + entry.count, 0);
  return {
    code: "historicalEsiDistribution",
    title: labels.sections.historicalEsi,
    columns: [
      column(labels, "esiLevel", labels.columns.esiLevel, "text"),
      column(labels, "count", labels.columns.count, "count"),
      column(labels, "proportion", labels.columns.proportion, "percent"),
    ],
    rows: distribution.map((entry) => {
      const proportion = total === 0 ? 0 : entry.count / total;
      return {
        code: `esi-${entry.level}`,
        cells: [
          cell(
            labels,
            "esiLevel",
            entry.level,
            `ESI ${entry.level} · ${common.esi[entry.level]}`,
            "text",
          ),
          cell(labels, "count", entry.count, formatNumber(entry.count, locale), "count"),
          cell(labels, "proportion", proportion, formatPercent(proportion, locale), "percent"),
        ],
      };
    }),
  };
}

function historicalComparisonSection(
  metrics: HistoricalMetrics,
  locale: Locale,
  labels: ReportLabels,
): ReportSection {
  const comparisons = [
    {
      code: "arrivals",
      label: labels.metrics.arrivals,
      unit: "count" as const,
      comparison: metrics.comparisons.arrivals,
    },
    {
      code: "discharges",
      label: labels.metrics.discharges,
      unit: "count" as const,
      comparison: metrics.comparisons.discharges,
    },
    {
      code: "criticalCases",
      label: labels.metrics.criticalCases,
      unit: "count" as const,
      comparison: metrics.comparisons.criticalCases,
    },
    {
      code: "averageWaitMinutes",
      label: labels.metrics.averageWait,
      unit: "minutes" as const,
      comparison: metrics.comparisons.averageWaitMinutes,
    },
  ];

  return {
    code: "historicalComparisons",
    title: labels.sections.historicalComparisons,
    columns: [
      column(labels, "metric", labels.columns.metric, "text"),
      column(labels, "unit", labels.columns.unit, "text"),
      column(labels, "current", labels.columns.current, "text"),
      column(labels, "previous", labels.columns.previous, "text"),
      column(labels, "difference", labels.columns.difference, "text"),
      column(labels, "relativeChange", labels.columns.relativeChange, "percent"),
      column(labels, "direction", labels.columns.direction, "text"),
      column(labels, "impact", labels.columns.impact, "text"),
    ],
    rows: comparisons.map(({ code, label, unit, comparison }) => ({
      code,
      cells: comparisonCells(label, unit, comparison, locale, labels),
    })),
  };
}

function comparisonCells(
  metricLabel: string,
  unit: "count" | "minutes",
  comparison: HistoricalComparison,
  locale: Locale,
  labels: ReportLabels,
): ReportCell[] {
  return [
    cell(labels, "metric", metricLabel, metricLabel, "text"),
    cell(labels, "unit", unit, labels.units[unit], "text"),
    cell(
      labels,
      "current",
      comparison.current,
      displayComparisonValue(comparison.current, unit, locale, labels),
      unit,
    ),
    cell(
      labels,
      "previous",
      comparison.previous,
      displayComparisonValue(comparison.previous, unit, locale, labels),
      unit,
    ),
    cell(
      labels,
      "difference",
      comparison.difference,
      displaySignedValue(comparison.difference, unit, locale, labels),
      unit,
    ),
    cell(
      labels,
      "relativeChange",
      comparison.relativeChange,
      comparison.relativeChange === null
        ? labels.unavailable
        : formatPercent(comparison.relativeChange, locale),
      "percent",
    ),
    cell(
      labels,
      "direction",
      comparison.direction,
      labels.directions[comparison.direction],
      "text",
    ),
    cell(labels, "impact", comparison.impact, labels.impacts[comparison.impact], "text"),
  ];
}

function displayComparisonValue(
  value: number | null,
  unit: "count" | "minutes",
  locale: Locale,
  labels: ReportLabels,
) {
  if (value === null) return labels.unavailable;
  return unit === "minutes" ? formatMinutes(value, locale) : formatNumber(value, locale);
}

function displaySignedValue(
  value: number | null,
  unit: "count" | "minutes",
  locale: Locale,
  labels: ReportLabels,
) {
  if (value === null) return labels.unavailable;
  const formatted =
    unit === "minutes"
      ? formatMinutes(Math.abs(value), locale)
      : formatNumber(Math.abs(value), locale);
  return value === 0 ? formatted : `${value > 0 ? "+" : "-"}${formatted}`;
}

function createGeneration(generatedAt: string, locale: Locale, labels: ReportLabels) {
  if (!/(?:Z|[+-]\d{2}:\d{2})$/.test(generatedAt) || Number.isNaN(Date.parse(generatedAt))) {
    throw new Error("Report generation timestamp must be a valid ISO timestamp with an offset");
  }
  const normalized = new Date(generatedAt).toISOString();
  return {
    generatedAt: normalized,
    displayValue: formatDateTime(normalized, locale, "UTC"),
    timeZone: "UTC" as const,
    label: labels.generationLabel,
    note: labels.generationNote,
  };
}

function reportLabels(locale: Locale) {
  const labels = resources[locale]?.reports;
  if (!labels) throw new Error("Unsupported report locale");
  return labels;
}

function assertSyntheticSource(
  value: { source: string; isSynthetic: boolean },
  expectedSource: "currentSnapshot" | "historicalFixture",
) {
  if (value.source !== expectedSource || value.isSynthetic !== true) {
    throw new Error(`Report source must be synthetic ${expectedSource}`);
  }
}

function datum(
  labels: ReportLabels,
  code: string,
  label: string,
  value: ReportValue,
  displayValue: string,
  unit: ReportUnitCode,
): ReportDatum {
  return { code, label, value, displayValue, unit, unitLabel: labels.units[unit] };
}

function column(
  labels: ReportLabels,
  code: string,
  label: string,
  unit: ReportUnitCode,
): ReportColumn {
  return { code, label, unit, unitLabel: labels.units[unit] };
}

function cell(
  labels: ReportLabels,
  columnCode: string,
  value: ReportValue,
  displayValue: string,
  unit: ReportUnitCode,
): ReportCell {
  return { columnCode, value, displayValue, unit, unitLabel: labels.units[unit] };
}

function displayMinutes(value: number | null, locale: Locale, labels: ReportLabels) {
  return value === null ? labels.unavailable : formatMinutes(value, locale);
}

function formatCalendarDate(value: string, locale: Locale) {
  return formatDate(`${value}T12:00:00Z`, locale, "UTC");
}

function deepFreeze<Value>(value: Value): Value {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
