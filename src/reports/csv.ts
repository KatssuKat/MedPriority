import { resources } from "@/i18n/resources";
import type { ReportDatum, ReportModel, ReportUnitCode, ReportValue } from "./model";

const utf8Bom = "\uFEFF";
const csvMimeType = "text/csv;charset=utf-8";

const csvColumns = [
  "sourceCode",
  "sourceLabel",
  "sourceVersion",
  "modelVersion",
  "periodCode",
  "periodLabel",
  "sectionCode",
  "sectionLabel",
  "rowCode",
  "metricCode",
  "metricLabel",
  "value",
  "displayValue",
  "unitCode",
  "unitLabel",
] as const;

type CsvColumn = (typeof csvColumns)[number];
type CsvRecord = Record<CsvColumn, ReportValue>;

export type CsvArtifact = {
  readonly blob: Blob;
  readonly fileName: string;
  readonly mimeType: typeof csvMimeType;
};

export function serializeReportCsv(report: ReportModel): string {
  assertSyntheticReport(report);
  const labels = resources[report.locale].reports.csv;
  const header = csvColumns.map((columnCode) => labels.headers[columnCode]);
  const records = reportRecords(report);
  const lines = [header, ...records.map((record) => csvColumns.map((column) => record[column]))];

  return `${utf8Bom}${lines.map((line) => line.map(escapeCsvField).join(",")).join("\r\n")}\r\n`;
}

export function createCsvArtifact(report: ReportModel): CsvArtifact {
  const csv = serializeReportCsv(report);
  return {
    blob: new Blob([csv], { type: csvMimeType }),
    fileName: createCsvFileName(report),
    mimeType: csvMimeType,
  };
}

export function createCsvFileName(report: ReportModel): string {
  assertSyntheticReport(report);
  const locale = safeFileSegment(report.locale);
  if (report.provenance.source === "currentSnapshot") {
    return `medpriority-snapshot-${locale}-model-v${report.modelVersion}.csv`;
  }

  const period = provenanceDetail(report, "period")?.value;
  const periodCode = safeFileSegment(typeof period === "string" ? period : "historical");
  return `medpriority-history-${periodCode}-${locale}-fixture-v${report.provenance.fixtureVersion}-model-v${report.modelVersion}.csv`;
}

function reportRecords(report: ReportModel): CsvRecord[] {
  const labels = resources[report.locale].reports;
  const source = report.provenance.source;
  const sourceField = provenanceDetail(report, "source");
  const periodField = provenanceDetail(report, "period");
  const base = {
    sourceCode: source,
    sourceLabel: sourceField?.displayValue ?? source,
    sourceVersion:
      report.provenance.source === "historicalFixture"
        ? report.provenance.fixtureVersion
        : report.modelVersion,
    modelVersion: report.modelVersion,
    periodCode:
      report.provenance.source === "historicalFixture" && typeof periodField?.value === "string"
        ? periodField.value
        : "currentSession",
    periodLabel:
      report.provenance.source === "historicalFixture"
        ? (periodField?.displayValue ?? "historical")
        : labels.csv.currentSession,
  } satisfies Pick<
    CsvRecord,
    "sourceCode" | "sourceLabel" | "sourceVersion" | "modelVersion" | "periodCode" | "periodLabel"
  >;

  const reportSection = labels.csv.sections.report;
  const metadata = [
    csvRecord(
      base,
      "report",
      reportSection,
      "report",
      "title",
      labels.csv.fields.title,
      report.title,
      report.title,
      "text",
      labels.units.text,
    ),
    csvRecord(
      base,
      "report",
      reportSection,
      "report",
      "demoWarning",
      labels.csv.fields.demoWarning,
      report.demoWarning,
      report.demoWarning,
      "text",
      labels.units.text,
    ),
    csvRecord(
      base,
      "report",
      reportSection,
      "generation",
      "generatedAt",
      labels.csv.fields.generatedAt,
      report.generation.generatedAt,
      report.generation.displayValue,
      "timestamp",
      labels.units.timestamp,
    ),
    csvRecord(
      base,
      "report",
      reportSection,
      "generation",
      "generationNote",
      labels.csv.fields.generationNote,
      report.generation.note,
      report.generation.note,
      "text",
      labels.units.text,
    ),
  ];

  const provenance = report.provenance.details.map((field) =>
    datumRecord(base, "provenance", labels.provenanceTitle, "provenance", field),
  );
  const summary = report.summary.metrics.map((metric) =>
    datumRecord(base, "summary", report.summary.title, "summary", metric),
  );
  const sections = report.sections.flatMap((section) =>
    section.rows.flatMap((row) =>
      row.cells.map((reportCell) => {
        const reportColumn = section.columns.find(
          (column) => column.code === reportCell.columnCode,
        );
        if (!reportColumn) {
          throw new Error(
            `Report cell ${section.code}.${row.code}.${reportCell.columnCode} has no column`,
          );
        }
        return csvRecord(
          base,
          section.code,
          section.title,
          row.code,
          reportCell.columnCode,
          reportColumn.label,
          reportCell.value,
          reportCell.displayValue,
          reportCell.unit,
          reportCell.unitLabel,
        );
      }),
    ),
  );

  return [...metadata, ...provenance, ...summary, ...sections];
}

function datumRecord(
  base: BaseRecord,
  sectionCode: string,
  sectionLabel: string,
  rowCode: string,
  datum: ReportDatum,
) {
  return csvRecord(
    base,
    sectionCode,
    sectionLabel,
    rowCode,
    datum.code,
    datum.label,
    datum.value,
    datum.displayValue,
    datum.unit,
    datum.unitLabel,
  );
}

type BaseRecord = Pick<
  CsvRecord,
  "sourceCode" | "sourceLabel" | "sourceVersion" | "modelVersion" | "periodCode" | "periodLabel"
>;

function csvRecord(
  base: BaseRecord,
  sectionCode: string,
  sectionLabel: string,
  rowCode: string,
  metricCode: string,
  metricLabel: string,
  value: ReportValue,
  displayValue: string,
  unitCode: ReportUnitCode,
  unitLabel: string,
): CsvRecord {
  return {
    ...base,
    sectionCode,
    sectionLabel,
    rowCode,
    metricCode,
    metricLabel,
    value,
    displayValue,
    unitCode,
    unitLabel,
  };
}

function provenanceDetail(report: ReportModel, code: string) {
  return report.provenance.details.find((field) => field.code === code);
}

function escapeCsvField(value: ReportValue) {
  const serialized =
    value === null ? "" : typeof value === "number" ? String(value) : safeText(value);
  const normalized = serialized.replace(/\r\n|\r|\n/g, "\r\n");
  return `"${normalized.replaceAll('"', '""')}"`;
}

function safeText(value: string) {
  return /^[\t\r\n ]*[=+@-]/.test(value) ? `'${value}` : value;
}

function safeFileSegment(value: string) {
  const segment = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return segment || "report";
}

function assertSyntheticReport(report: ReportModel) {
  if (
    report.isSynthetic !== true ||
    report.provenance.isSynthetic !== true ||
    !["currentSnapshot", "historicalFixture"].includes(report.provenance.source)
  ) {
    throw new Error("CSV reports require an explicitly synthetic report model");
  }
}
