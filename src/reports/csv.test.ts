import { describe, expect, it, vi } from "vitest";
import { dayHistoricalFixture } from "@/analytics/historicalFixtures";
import { createCurrentSnapshot } from "@/analytics/selectors";
import { initialPatients } from "@/demo/fixtures";
import { createCsvArtifact, createCsvFileName, serializeReportCsv } from "./csv";
import { buildHistoricalReport, buildSnapshotReport, type ReportModel } from "./model";

const generatedAt = "2026-09-02T15:45:00-07:00";

describe("report CSV serialization", () => {
  it("creates a localized snapshot CSV with stable codes and explicit provenance", async () => {
    const report = buildSnapshotReport(createCurrentSnapshot(initialPatients), "es", generatedAt);
    const csv = serializeReportCsv(report);
    const rows = parseCsv(csv);
    const artifact = createCsvArtifact(report);

    expect(rows[0]).toEqual([
      "Código de fuente",
      "Fuente",
      "Versión de fuente",
      "Versión del modelo",
      "Código de período",
      "Período",
      "Código de sección",
      "Sección",
      "Código de fila",
      "Código de métrica",
      "Métrica",
      "Valor",
      "Valor mostrado",
      "Código de unidad",
      "Unidad",
    ]);
    expect(rows.every((row) => row.length === 15)).toBe(true);
    expect(findRecord(rows, "summary", "patientsPresent")).toEqual([
      "currentSnapshot",
      "Snapshot sintético actual de la sesión",
      "1",
      "1",
      "currentSession",
      "Sesión local actual",
      "summary",
      "Resumen",
      "summary",
      "patientsPresent",
      "Pacientes presentes",
      "10",
      "10",
      "count",
      "conteo",
    ]);
    expect(findRecord(rows, "report", "demoWarning")?.[11]).toContain("DATOS SINTÉTICOS");
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(artifact.fileName).toBe("medpriority-snapshot-es-model-v1.csv");
    expect(artifact.fileName).toMatch(/^[a-z0-9.-]+$/);
    expect(artifact.mimeType).toBe("text/csv;charset=utf-8");
    expect(artifact.blob.type).toBe("text/csv;charset=utf-8");

    const bytes = new Uint8Array(await artifact.blob.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes)).toContain("ATENCIÓN CLÍNICA");
  });

  it("serializes historical fixture version, period, raw metrics, and per-cell units", () => {
    const report = buildHistoricalReport(dayHistoricalFixture, "en", generatedAt);
    const rows = parseCsv(serializeReportCsv(report));

    expect(rows[0]?.slice(0, 6)).toEqual([
      "Source code",
      "Source",
      "Source version",
      "Model version",
      "Period code",
      "Period",
    ]);
    const averageWait = findRecord(rows, "historicalSeries", "averageWaitMinutes", "bucket-1");
    expect(averageWait?.slice(0, 6)).toEqual([
      "historicalFixture",
      "Synthetic historical fixture",
      "1",
      "1",
      "day",
      "Fixed day",
    ]);
    expect(Number(averageWait?.[11])).toBeCloseTo(38 / 3, 8);
    expect(averageWait?.slice(13)).toEqual(["minutes", "minutes"]);

    const comparison = findRecord(rows, "historicalComparisons", "current", "arrivals");
    expect(comparison?.[11]).toBe("22");
    expect(comparison?.slice(13)).toEqual(["count", "count"]);
    expect(createCsvFileName(report)).toBe("medpriority-history-day-en-fixture-v1-model-v1.csv");
  });

  it("applies RFC 4180 escaping and neutralizes only dangerous text values", () => {
    const source = buildSnapshotReport(createCurrentSnapshot(initialPatients), "en", generatedAt);
    const report = structuredClone(source) as MutableReport;
    report.title = 'Quarterly, "demo"\nreport';
    report.demoWarning = " =SUM(A1:A2)";
    report.generation.note = "@run";
    const count = report.summary.metrics.find((metric) => metric.code === "patientsPresent");
    if (!count) throw new Error("Expected patientsPresent metric");
    count.value = -10;
    count.displayValue = "-10";

    const csv = serializeReportCsv(report);
    const rows = parseCsv(csv);

    expect(csv).toContain('"Quarterly, ""demo""\r\nreport"');
    expect(findRecord(rows, "report", "title")?.[11]).toBe('Quarterly, "demo"\r\nreport');
    expect(findRecord(rows, "report", "demoWarning")?.[11]).toBe("' =SUM(A1:A2)");
    expect(findRecord(rows, "report", "generationNote")?.[11]).toBe("'@run");
    expect(findRecord(rows, "summary", "patientsPresent")?.[11]).toBe("-10");
    expect(findRecord(rows, "summary", "patientsPresent")?.[12]).toBe("'-10");
  });

  it("creates artifacts without network requests or local-storage writes and rejects unsafe models", () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const storageSpy = vi.spyOn(Storage.prototype, "setItem");
    const report = buildHistoricalReport(dayHistoricalFixture, "es", generatedAt);

    expect(() => createCsvArtifact(report)).not.toThrow();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();

    const unsafe = {
      ...structuredClone(report),
      isSynthetic: false,
    } as unknown as ReportModel;
    expect(() => createCsvArtifact(unsafe)).toThrow(
      "CSV reports require an explicitly synthetic report model",
    );

    fetchSpy.mockRestore();
    storageSpy.mockRestore();
  });
});

function findRecord(rows: string[][], section: string, metric: string, rowCode?: string) {
  return rows.find(
    (row) =>
      row[6] === section && row[9] === metric && (rowCode === undefined || row[8] === rowCode),
  );
}

function parseCsv(csv: string) {
  const input = csv.startsWith("\uFEFF") ? csv.slice(1) : csv;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\r" && input[index + 1] === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      index += 1;
    } else {
      field += character;
    }
  }

  if (field || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

type DeepMutable<Value> = Value extends readonly (infer Item)[]
  ? DeepMutable<Item>[]
  : Value extends object
    ? { -readonly [Key in keyof Value]: DeepMutable<Value[Key]> }
    : Value;

type MutableReport = DeepMutable<ReportModel>;
