import {
  Activity,
  AlertTriangle,
  Clock,
  FileBarChart,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  type LucideIcon,
  Minus,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  CurrentSnapshot,
  HistoricalFixture,
  HistoricalPeriodCode,
} from "@/analytics/contracts";
import { historicalFixtures } from "@/analytics/historicalFixtures";
import { selectHistoricalMetrics, selectSnapshotMetrics } from "@/analytics/selectors";
import { AppShell } from "@/components/AppShell";
import { SimulationDialog } from "@/components/SimulationDialog";
import { useDemoData } from "@/demo/DemoDataProvider";
import type { Locale } from "@/i18n/config";
import {
  formatDate,
  formatDateTime,
  formatMinutes,
  formatNumber,
  formatPercent,
  formatTime,
} from "@/i18n/format";
import { createCsvArtifact } from "@/reports/csv";
import { downloadArtifact } from "@/reports/download";
import { buildHistoricalReport, buildSnapshotReport } from "@/reports/model";
import { createPdfArtifact } from "@/reports/pdf";

const periods: HistoricalPeriodCode[] = ["day", "week", "month", "ytd"];

type HistoricalMetrics = ReturnType<typeof selectHistoricalMetrics>;
type HistoricalComparison =
  HistoricalMetrics["comparisons"][keyof HistoricalMetrics["comparisons"]];
type HistoricalBucket = HistoricalMetrics["series"]["current"][number];

export function AdminAnalytics() {
  const { t, i18n } = useTranslation();
  const { currentSnapshot } = useDemoData();
  const [period, setPeriod] = useState<HistoricalPeriodCode>("day");
  const [periodChanged, setPeriodChanged] = useState(false);
  const [simulation, setSimulation] = useState<string | null>(null);
  const [result, setResult] = useState(false);
  const locale = (i18n.resolvedLanguage === "en" ? "en" : "es") as Locale;
  const snapshot = selectSnapshotMetrics(currentSnapshot);
  const historical = selectHistoricalMetrics(historicalFixtures[period]);
  const bucketLabel = (bucket: HistoricalBucket) =>
    period === "day"
      ? formatTime(bucket.start, locale, historical.timeZone)
      : formatDate(bucket.start, locale, historical.timeZone);

  return (
    <AppShell>
      <div className="space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">{t("admin:title")}</h1>
            <p className="text-sm text-muted-foreground">{t("admin:subtitle")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setResult(false);
                setSimulation(t("admin:schedule"));
              }}
              className="inline-flex h-11 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm"
            >
              <FileBarChart className="size-4" aria-hidden="true" />
              {t("admin:schedule")}
            </button>
          </div>
        </header>
        {result && (
          <p role="status" className="text-sm text-success">
            {t("common:simulation.complete")}
          </p>
        )}

        <section aria-labelledby="current-snapshot-title" className="space-y-5">
          <SectionHeader
            id="current-snapshot-title"
            title={t("admin:current.title")}
            description={t("admin:current.description")}
            source={t("admin:current.source")}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <BigKpi
              icon={Users}
              label={t("admin:kpis.present")}
              value={formatNumber(snapshot.presentCount, locale)}
            />
            <BigKpi
              icon={Clock}
              label={t("admin:kpis.wait")}
              value={formatOptionalMinutes(
                snapshot.averageWaitMinutes,
                locale,
                t("admin:unavailable"),
              )}
            />
            <BigKpi
              icon={Activity}
              label={t("admin:kpis.saturation")}
              value={formatPercent(snapshot.saturation, locale)}
            />
            <BigKpi
              icon={AlertTriangle}
              label={t("admin:kpis.criticalPresent")}
              value={formatNumber(snapshot.criticalCount, locale)}
            />
          </div>

          <div className="grid grid-cols-12 gap-6">
            <section className="col-span-12 rounded-2xl border border-border bg-surface p-6 lg:col-span-5">
              <h3 className="font-semibold">{t("admin:current.esiTitle")}</h3>
              <p className="text-xs text-muted-foreground">{t("admin:current.esiDescription")}</p>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-sm">
                  <caption className="sr-only">{t("admin:current.esiTable")}</caption>
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="pb-2 font-medium" scope="col">
                        {t("admin:current.level")}
                      </th>
                      <th className="pb-2 text-right font-medium" scope="col">
                        {t("admin:current.count")}
                      </th>
                      <th className="pb-2 pl-4 font-medium" scope="col">
                        {t("admin:current.percentage")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.esiDistribution.map((entry) => (
                      <tr key={entry.level} className="border-b border-border/60 last:border-0">
                        <th className="py-3 text-left font-medium" scope="row">
                          ESI {entry.level} · {t(`common:esi.${entry.level}`)}
                        </th>
                        <td className="py-3 text-right font-mono">
                          {formatNumber(entry.count, locale)}
                        </td>
                        <td className="min-w-32 py-3 pl-4">
                          <div className="flex items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full bg-primary"
                                style={{ width: `${entry.proportion * 100}%` }}
                                aria-hidden="true"
                              />
                            </div>
                            <span className="w-12 text-right font-mono text-muted-foreground">
                              {formatPercent(entry.proportion, locale)}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="col-span-12 rounded-2xl border border-border bg-surface p-6 lg:col-span-7">
              <h3 className="font-semibold">{t("admin:current.zoneTitle")}</h3>
              <p className="text-xs text-muted-foreground">{t("admin:current.zoneDescription")}</p>
              <div className="mt-5 space-y-5">
                {snapshot.zoneOccupancy.map((entry) => (
                  <div key={entry.zone}>
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span className="font-medium">{t(`common:zones.${entry.zone}`)}</span>
                      <span className="font-mono text-muted-foreground">
                        {t("admin:current.occupancy", {
                          count: formatNumber(entry.count, locale),
                          capacity: formatNumber(entry.capacity, locale),
                          percent: formatPercent(entry.saturation, locale),
                        })}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={t("admin:current.zoneProgress", {
                        zone: t(`common:zones.${entry.zone}`),
                      })}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Number((Math.min(entry.saturation, 1) * 100).toFixed(1))}
                      aria-valuetext={t("admin:current.occupancy", {
                        count: formatNumber(entry.count, locale),
                        capacity: formatNumber(entry.capacity, locale),
                        percent: formatPercent(entry.saturation, locale),
                      })}
                      className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className={zoneBarClass(entry.saturation)}
                        style={{ width: `${Math.min(entry.saturation, 1) * 100}%` }}
                      />
                    </div>
                    {entry.overCapacity > 0 && (
                      <p className="mt-1 text-xs font-medium text-destructive">
                        {t("admin:current.overCapacity", {
                          count: formatNumber(entry.overCapacity, locale),
                        })}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>
        </section>

        <section aria-labelledby="historical-title" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeader
              id="historical-title"
              title={t("admin:historical.title")}
              description={t("admin:historical.description")}
              source={t("admin:historical.source")}
            />
            <div>
              <label
                className="mb-1 block text-xs font-medium text-muted-foreground"
                htmlFor="period"
              >
                {t("admin:period")}
              </label>
              <select
                id="period"
                value={period}
                onChange={(event) => {
                  setPeriod(event.target.value as HistoricalPeriodCode);
                  setPeriodChanged(true);
                }}
                className="h-11 rounded-lg border border-border bg-surface px-3 text-sm"
              >
                {periods.map((periodCode) => (
                  <option key={periodCode} value={periodCode}>
                    {t(`admin:periods.${periodCode}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {periodChanged && (
            <p className="text-sm text-muted-foreground" role="status">
              {t("admin:periodSelected", { period: t(`admin:periods.${period}`) })}
            </p>
          )}

          <dl className="grid gap-4 rounded-2xl border border-border bg-muted/30 p-5 text-sm sm:grid-cols-2 lg:grid-cols-5">
            <Metadata label={t("admin:metadata.fixtureId")} value={historical.fixtureId} />
            <Metadata
              label={t("admin:metadata.version")}
              value={formatNumber(historical.fixtureVersion, locale)}
            />
            <Metadata
              label={t("admin:metadata.anchorDate")}
              value={formatDate(`${historical.anchorDate}T12:00:00Z`, locale, historical.timeZone)}
            />
            <Metadata label={t("admin:metadata.timeZone")} value={historical.timeZone} />
            <Metadata
              label={t("admin:metadata.range")}
              value={`${formatDateTime(
                historical.ranges.current.start,
                locale,
                historical.timeZone,
              )} – ${formatDateTime(
                historical.ranges.current.endExclusive,
                locale,
                historical.timeZone,
              )} ${t("admin:metadata.endExclusive")}`}
            />
          </dl>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <BigKpi
              icon={Users}
              label={t("admin:kpis.arrivals")}
              value={formatNumber(historical.totals.current.arrivals, locale)}
              trend={trendView(historical.comparisons.arrivals, locale, "count")}
            />
            <BigKpi
              icon={Activity}
              label={t("admin:kpis.discharges")}
              value={formatNumber(historical.totals.current.discharges, locale)}
              trend={trendView(historical.comparisons.discharges, locale, "count")}
            />
            <BigKpi
              icon={Clock}
              label={t("admin:kpis.historicalWait")}
              value={formatOptionalMinutes(
                historical.totals.current.averageWaitMinutes,
                locale,
                t("admin:unavailable"),
              )}
              trend={trendView(historical.comparisons.averageWaitMinutes, locale, "minutes")}
            />
            <BigKpi
              icon={AlertTriangle}
              label={t("admin:kpis.criticalCases")}
              value={formatNumber(historical.totals.current.criticalCases, locale)}
              trend={trendView(historical.comparisons.criticalCases, locale, "count")}
            />
          </div>

          <div className="grid grid-cols-12 gap-6">
            <HistoricalFlowChart
              buckets={historical.series.current}
              bucketLabel={bucketLabel}
              locale={locale}
            />
            <HistoricalWaitChart
              buckets={historical.series.current}
              bucketLabel={bucketLabel}
              locale={locale}
            />
          </div>
        </section>

        <Reports
          currentSnapshot={currentSnapshot}
          historicalFixture={historicalFixtures[period]}
          locale={locale}
        />
      </div>
      <SimulationDialog
        action={simulation}
        onClose={() => setSimulation(null)}
        onConfirm={() => {
          setSimulation(null);
          setResult(true);
        }}
      />
    </AppShell>
  );
}

function SectionHeader({
  id,
  title,
  description,
  source,
}: {
  id: string;
  title: string;
  description: string;
  source: string;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
          {source}
        </span>
      </div>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function Metadata({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words font-mono text-xs">{value}</dd>
    </div>
  );
}

function BigKpi({
  icon: Icon,
  label,
  value,
  trend,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  trend?: {
    direction: HistoricalComparison["direction"];
    impact: HistoricalComparison["impact"];
    delta: string;
  };
}) {
  const { t } = useTranslation();
  const TrendIcon =
    trend?.direction === "up" ? TrendingUp : trend?.direction === "down" ? TrendingDown : Minus;
  const trendColor =
    trend?.impact === "positive"
      ? "text-success"
      : trend?.impact === "negative"
        ? "text-destructive"
        : "text-muted-foreground";

  return (
    <article className="rounded-2xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {label}
        </div>
        <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
      </div>
      <div className="mt-3 text-3xl font-semibold tracking-tight">{value}</div>
      {trend ? (
        <div className={`mt-2 text-xs ${trendColor}`}>
          <div className="flex items-center gap-1 font-medium">
            <TrendIcon className="size-3" aria-hidden="true" />
            {trend.delta} · {t(`admin:trends.direction.${trend.direction}`)}
          </div>
          <div className="mt-1">
            {t(`admin:trends.impact.${trend.impact}`)} · {t("admin:versus")}
          </div>
        </div>
      ) : (
        <div className="mt-2 text-xs text-muted-foreground">{t("admin:current.sessionValue")}</div>
      )}
    </article>
  );
}

function HistoricalFlowChart({
  buckets,
  bucketLabel,
  locale,
}: {
  buckets: HistoricalBucket[];
  bucketLabel: (bucket: HistoricalBucket) => string;
  locale: Locale;
}) {
  const { t } = useTranslation();
  const width = 720;
  const height = 250;
  const left = 48;
  const top = 20;
  const bottom = 48;
  const plotWidth = width - left - 16;
  const plotHeight = height - top - bottom;
  const maximum = Math.max(1, ...buckets.flatMap((bucket) => [bucket.arrivals, bucket.discharges]));
  const groupWidth = plotWidth / buckets.length;
  const barWidth = Math.max(4, Math.min(24, (groupWidth - 8) / 2));

  return (
    <figure className="col-span-12 rounded-2xl border border-border bg-surface p-6 lg:col-span-7">
      <figcaption>
        <h3 className="font-semibold">{t("admin:charts.flowTitle")}</h3>
        <p className="text-xs text-muted-foreground">{t("admin:charts.flowDescription")}</p>
      </figcaption>
      <p className="mt-3 text-sm">{t("admin:charts.flowSummary")}</p>
      <div className="mt-4 flex gap-4 text-xs">
        <Legend color="bg-primary" label={t("admin:arrivals")} />
        <Legend color="bg-priority-high" label={t("admin:discharges")} />
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="mt-2 h-64 w-full" aria-hidden="true">
        <text x="12" y="14" className="fill-muted-foreground text-[10px]">
          {t("admin:charts.countUnit")}
        </text>
        {[0, 0.5, 1].map((ratio) => {
          const y = top + plotHeight * (1 - ratio);
          return (
            <g key={ratio}>
              <line
                x1={left}
                x2={width - 16}
                y1={y}
                y2={y}
                className="stroke-border"
                strokeWidth="1"
              />
              <text
                x={left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {formatNumber(Math.round(maximum * ratio), locale)}
              </text>
            </g>
          );
        })}
        {buckets.map((bucket, index) => {
          const x = left + index * groupWidth + (groupWidth - barWidth * 2) / 2;
          const arrivalsHeight = (bucket.arrivals / maximum) * plotHeight;
          const dischargesHeight = (bucket.discharges / maximum) * plotHeight;
          return (
            <g key={bucket.start}>
              <rect
                x={x}
                y={top + plotHeight - arrivalsHeight}
                width={barWidth}
                height={arrivalsHeight}
                rx="2"
                className="fill-primary"
              />
              <rect
                x={x + barWidth}
                y={top + plotHeight - dischargesHeight}
                width={barWidth}
                height={dischargesHeight}
                rx="2"
                className="fill-priority-high"
              />
              <text
                x={left + index * groupWidth + groupWidth / 2}
                y={height - 22}
                textAnchor="middle"
                className="fill-muted-foreground text-[9px]"
              >
                {bucketLabel(bucket)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="mb-2 text-left text-xs text-muted-foreground">
            {t("admin:charts.flowTable")}
          </caption>
          <thead>
            <tr className="border-b border-border text-left">
              <th className="py-2 font-medium" scope="col">
                {t("admin:charts.bucket")}
              </th>
              <th className="py-2 text-right font-medium" scope="col">
                {t("admin:arrivals")}
              </th>
              <th className="py-2 text-right font-medium" scope="col">
                {t("admin:discharges")}
              </th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((bucket) => (
              <tr key={bucket.start} className="border-b border-border/60 last:border-0">
                <th className="py-2 text-left font-normal" scope="row">
                  {bucketLabel(bucket)}
                </th>
                <td className="py-2 text-right font-mono">
                  {formatNumber(bucket.arrivals, locale)}
                </td>
                <td className="py-2 text-right font-mono">
                  {formatNumber(bucket.discharges, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function HistoricalWaitChart({
  buckets,
  bucketLabel,
  locale,
}: {
  buckets: HistoricalBucket[];
  bucketLabel: (bucket: HistoricalBucket) => string;
  locale: Locale;
}) {
  const { t } = useTranslation();
  const width = 520;
  const height = 250;
  const left = 48;
  const top = 20;
  const bottom = 48;
  const plotWidth = width - left - 16;
  const plotHeight = height - top - bottom;
  const waits = buckets.flatMap((bucket) =>
    bucket.averageWaitMinutes === null ? [] : bucket.averageWaitMinutes,
  );
  const maximum = Math.max(1, ...waits);
  const points = buckets.flatMap((bucket, index) => {
    if (bucket.averageWaitMinutes === null) return [];
    const x = left + (index + 0.5) * (plotWidth / buckets.length);
    const y = top + plotHeight * (1 - bucket.averageWaitMinutes / maximum);
    return [`${x},${y}`];
  });

  return (
    <figure className="col-span-12 rounded-2xl border border-border bg-surface p-6 lg:col-span-5">
      <figcaption>
        <h3 className="font-semibold">{t("admin:charts.waitTitle")}</h3>
        <p className="text-xs text-muted-foreground">{t("admin:charts.waitDescription")}</p>
      </figcaption>
      <p className="mt-3 text-sm">{t("admin:charts.waitSummary")}</p>
      <svg viewBox={`0 0 ${width} ${height}`} className="mt-4 h-64 w-full" aria-hidden="true">
        {[0, 0.5, 1].map((ratio) => {
          const y = top + plotHeight * (1 - ratio);
          return (
            <g key={ratio}>
              <line
                x1={left}
                x2={width - 16}
                y1={y}
                y2={y}
                className="stroke-border"
                strokeWidth="1"
              />
              <text
                x={left - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {formatNumber(Math.round(maximum * ratio), locale)}
              </text>
            </g>
          );
        })}
        <polyline
          points={points.join(" ")}
          fill="none"
          className="stroke-primary motion-reduce:transition-none"
          strokeWidth="3"
        />
        {buckets.map((bucket, index) => {
          const x = left + (index + 0.5) * (plotWidth / buckets.length);
          const wait = bucket.averageWaitMinutes;
          return (
            <g key={bucket.start}>
              {wait !== null && (
                <circle
                  cx={x}
                  cy={top + plotHeight * (1 - wait / maximum)}
                  r="4"
                  className="fill-primary stroke-surface"
                  strokeWidth="2"
                />
              )}
              <text
                x={x}
                y={height - 22}
                textAnchor="middle"
                className="fill-muted-foreground text-[9px]"
              >
                {bucketLabel(bucket)}
              </text>
            </g>
          );
        })}
        <text x="12" y="14" className="fill-muted-foreground text-[10px]">
          {t("admin:charts.minutes")}
        </text>
      </svg>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="mb-2 text-left text-xs text-muted-foreground">
            {t("admin:charts.waitTable")}
          </caption>
          <thead>
            <tr className="border-b border-border text-left">
              <th className="py-2 font-medium" scope="col">
                {t("admin:charts.bucket")}
              </th>
              <th className="py-2 text-right font-medium" scope="col">
                {t("admin:averageWait")}
              </th>
              <th className="py-2 text-right font-medium" scope="col">
                {t("admin:charts.observations")}
              </th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((bucket) => (
              <tr key={bucket.start} className="border-b border-border/60 last:border-0">
                <th className="py-2 text-left font-normal" scope="row">
                  {bucketLabel(bucket)}
                </th>
                <td className="py-2 text-right font-mono">
                  {formatOptionalMinutes(bucket.averageWaitMinutes, locale, t("admin:unavailable"))}
                </td>
                <td className="py-2 text-right font-mono">
                  {formatNumber(bucket.waitObservationCount, locale)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function Reports({
  currentSnapshot,
  historicalFixture,
  locale,
}: {
  currentSnapshot: CurrentSnapshot;
  historicalFixture: HistoricalFixture;
  locale: Locale;
}) {
  const { t } = useTranslation();
  const [source, setSource] = useState<"currentSnapshot" | "historicalFixture">("currentSnapshot");
  const [downloadState, setDownloadState] = useState<
    | { status: "idle" }
    | { status: "generating"; format: "csv" | "pdf" }
    | { status: "success"; format: "csv" | "pdf"; fileName: string }
    | { status: "error"; format: "csv" | "pdf" }
  >({ status: "idle" });
  const isGenerating = downloadState.status === "generating";

  async function handleDownload(format: "csv" | "pdf") {
    setDownloadState({ status: "generating", format });
    try {
      const generatedAt = new Date().toISOString();
      const report =
        source === "currentSnapshot"
          ? buildSnapshotReport(currentSnapshot, locale, generatedAt)
          : buildHistoricalReport(historicalFixture, locale, generatedAt);
      const artifact =
        format === "csv" ? createCsvArtifact(report) : await createPdfArtifact(report);
      downloadArtifact(artifact);
      setDownloadState({ status: "success", format, fileName: artifact.fileName });
    } catch {
      setDownloadState({ status: "error", format });
    }
  }

  return (
    <section
      aria-labelledby="reports-title"
      aria-busy={isGenerating}
      className="min-w-0 rounded-2xl border border-border bg-surface p-6"
    >
      <div>
        <h2 id="reports-title" className="font-semibold">
          {t("admin:reports")}
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          {t("admin:reportsDescription")}
        </p>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="report-source">
            {t("admin:reportCenter.sourceLabel")}
          </label>
          <select
            id="report-source"
            value={source}
            disabled={isGenerating}
            onChange={(event) => {
              setSource(event.target.value as "currentSnapshot" | "historicalFixture");
              setDownloadState({ status: "idle" });
            }}
            className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm"
          >
            <option value="currentSnapshot">
              {t("admin:reportCenter.sources.currentSnapshot")}
            </option>
            <option value="historicalFixture">
              {t("admin:reportCenter.sources.historicalFixture")}
            </option>
          </select>
          <p className="mt-2 text-xs text-muted-foreground">
            {source === "currentSnapshot"
              ? t("admin:reportCenter.snapshotDescription")
              : t("admin:reportCenter.historicalDescription", {
                  fixtureId: historicalFixture.fixtureId,
                  period: t(`admin:periods.${historicalFixture.period}`),
                })}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <DownloadButton
            format="csv"
            icon={FileSpreadsheet}
            isGenerating={downloadState.status === "generating" && downloadState.format === "csv"}
            disabled={isGenerating}
            onClick={() => void handleDownload("csv")}
          />
          <DownloadButton
            format="pdf"
            icon={FileText}
            isGenerating={downloadState.status === "generating" && downloadState.format === "pdf"}
            disabled={isGenerating}
            onClick={() => void handleDownload("pdf")}
          />
        </div>
      </div>

      <p className="mt-4 text-xs text-muted-foreground">{t("admin:reportCenter.localOnly")}</p>
      {downloadState.status === "generating" && (
        <p role="status" className="mt-4 text-sm text-muted-foreground">
          {t("admin:reportCenter.generating", {
            format: downloadState.format.toUpperCase(),
          })}
        </p>
      )}
      {downloadState.status === "success" && (
        <p role="status" className="mt-4 break-words text-sm text-success">
          {t("admin:reportCenter.success", { fileName: downloadState.fileName })}
        </p>
      )}
      {downloadState.status === "error" && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-destructive/40 bg-destructive/5 p-3"
        >
          <p className="text-sm text-destructive">
            {t("admin:reportCenter.error", { format: downloadState.format.toUpperCase() })}
          </p>
          <button
            type="button"
            onClick={() => void handleDownload(downloadState.format)}
            className="mt-2 text-sm font-medium text-primary underline underline-offset-4"
          >
            {t("admin:reportCenter.retry", { format: downloadState.format.toUpperCase() })}
          </button>
        </div>
      )}
    </section>
  );
}

function DownloadButton({
  format,
  icon: Icon,
  isGenerating,
  disabled,
  onClick,
}: {
  format: "csv" | "pdf";
  icon: LucideIcon;
  isGenerating: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-11 min-w-32 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium disabled:cursor-wait disabled:opacity-60"
    >
      {isGenerating ? (
        <LoaderCircle
          className="size-4 animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : (
        <Icon className="size-4" aria-hidden="true" />
      )}
      {isGenerating
        ? t("admin:reportCenter.generatingButton", { format: format.toUpperCase() })
        : t("admin:reportCenter.download", { format: format.toUpperCase() })}
    </button>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`size-2.5 rounded-sm ${color}`} aria-hidden="true" />
      {label}
    </div>
  );
}

function formatOptionalMinutes(value: number | null, locale: Locale, unavailable: string) {
  return value === null ? unavailable : formatMinutes(Math.round(value), locale);
}

function trendView(comparison: HistoricalComparison, locale: Locale, kind: "count" | "minutes") {
  const difference = comparison.difference;
  const absolute = Math.abs(difference ?? 0);
  const formatted =
    kind === "minutes" ? formatMinutes(absolute, locale) : formatNumber(absolute, locale);
  const sign = difference === null || difference === 0 ? "" : difference > 0 ? "+" : "−";
  return {
    direction: comparison.direction,
    impact: comparison.impact,
    delta: comparison.comparable ? `${sign}${formatted}` : "—",
  };
}

function zoneBarClass(saturation: number) {
  if (saturation > 1) return "h-full bg-destructive";
  if (saturation >= 0.8) return "h-full bg-priority-high";
  return "h-full bg-primary";
}
