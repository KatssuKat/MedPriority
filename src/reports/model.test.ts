import { describe, expect, it, vi } from "vitest";
import type { CurrentSnapshot, HistoricalFixture } from "@/analytics/contracts";
import { dayHistoricalFixture } from "@/analytics/historicalFixtures";
import { createCurrentSnapshot } from "@/analytics/selectors";
import type { DemoPatient } from "@/demo/domain";
import { initialPatients } from "@/demo/fixtures";
import { buildHistoricalReport, buildSnapshotReport, reportModelVersion } from "./model";

const generatedAt = "2026-09-02T15:45:00-07:00";

describe("snapshot report model", () => {
  it("captures a detached, immutable synthetic analytics snapshot", () => {
    const patients = structuredClone(initialPatients) as DemoPatient[];
    const snapshot = createCurrentSnapshot(patients);
    const report = buildSnapshotReport(snapshot, "es", generatedAt);

    expect(report).toMatchObject({
      modelVersion: reportModelVersion,
      kind: "snapshot",
      isSynthetic: true,
      locale: "es",
      title: "Reporte del snapshot sintético actual",
      provenance: {
        source: "currentSnapshot",
        isSynthetic: true,
        captureMode: "downloadRequest",
      },
    });
    expect(report.demoWarning).toContain("NO USAR PARA ATENCIÓN CLÍNICA");
    expect(report.generation).toMatchObject({
      generatedAt: "2026-09-02T22:45:00.000Z",
      timeZone: "UTC",
      label: "Generado localmente",
    });
    expect(report.generation.note).toContain("no una observación clínica");
    expect(summaryValue(report, "patientsPresent")).toBe(10);
    expect(summaryValue(report, "averageWaitMinutes")).toBeCloseTo(17.78, 2);
    expect(section(report, "snapshotEsiDistribution").rows).toHaveLength(5);
    expect(section(report, "snapshotZoneOccupancy").rows).toHaveLength(3);
    expect(JSON.stringify(report)).not.toMatch(/DEMO-0001|Elena Torres|MRN/i);
    expect(Object.isFrozen(report)).toBe(true);
    expect(Object.isFrozen(report.sections[0]?.rows)).toBe(true);

    patients[0].waitMinutes = 999;
    patients.push({ ...patients[0], id: "MUTATED-AFTER-CAPTURE" });

    expect(summaryValue(report, "patientsPresent")).toBe(10);
    expect(summaryValue(report, "averageWaitMinutes")).toBeCloseTo(17.78, 2);
    expect(JSON.stringify(report)).not.toContain("MUTATED-AFTER-CAPTURE");
  });

  it("preserves empty and unknown values without inventing metrics", () => {
    const report = buildSnapshotReport(createCurrentSnapshot([]), "en", generatedAt);

    expect(summaryValue(report, "patientsPresent")).toBe(0);
    expect(summaryValue(report, "averageWaitMinutes")).toBeNull();
    expect(summaryDisplay(report, "averageWaitMinutes")).toBe("Unavailable");
    expect(
      section(report, "snapshotEsiDistribution").rows.every(
        (row) => row.cells.find((cell) => cell.columnCode === "proportion")?.value === 0,
      ),
    ).toBe(true);
  });
});

describe("historical report model", () => {
  it("retains exact fixture provenance and builds reusable tabular sections", () => {
    const report = buildHistoricalReport(dayHistoricalFixture, "en", generatedAt);

    expect(report).toMatchObject({
      modelVersion: reportModelVersion,
      kind: "historical",
      isSynthetic: true,
      locale: "en",
      provenance: {
        source: "historicalFixture",
        fixtureId: "medpriority-history-day",
        fixtureVersion: 1,
        schemaVersion: 1,
      },
    });
    expect(provenanceValue(report, "period")).toBe("day");
    expect(provenanceValue(report, "granularity")).toBe("fourHours");
    expect(provenanceValue(report, "timeZone")).toBe("America/Los_Angeles");
    expect(provenanceValue(report, "rangeStart")).toBe("2026-08-31T00:00:00-07:00");
    expect(provenanceValue(report, "rangeEndExclusive")).toBe("2026-09-01T00:00:00-07:00");
    expect(summaryValue(report, "arrivals")).toBe(22);
    expect(summaryValue(report, "averageWaitMinutes")).toBe(16);
    expect(section(report, "historicalSeries").rows).toHaveLength(6);
    expect(section(report, "historicalEsiDistribution").rows).toHaveLength(5);

    const arrivalsComparison = section(report, "historicalComparisons").rows.find(
      (row) => row.code === "arrivals",
    );
    expect(arrivalsComparison?.cells).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ columnCode: "unit", value: "count", displayValue: "count" }),
        expect.objectContaining({
          columnCode: "direction",
          value: "up",
          displayValue: "Increased",
        }),
        expect.objectContaining({
          columnCode: "impact",
          value: "neutral",
          displayValue: "Neutral",
        }),
      ]),
    );
    expect(Object.isFrozen(report.provenance.details)).toBe(true);
  });

  it("localizes labels and display values without changing raw metrics", () => {
    const spanish = buildHistoricalReport(dayHistoricalFixture, "es", generatedAt);
    const english = buildHistoricalReport(dayHistoricalFixture, "en", generatedAt);

    expect(summaryValue(spanish, "averageWaitMinutes")).toBe(
      summaryValue(english, "averageWaitMinutes"),
    );
    expect(summaryDisplay(spanish, "averageWaitMinutes")).toContain("min");
    expect(summaryDisplay(english, "averageWaitMinutes")).toContain("min");
    expect(spanish.summary.title).toBe("Resumen");
    expect(english.summary.title).toBe("Summary");
    expect(provenanceDisplay(spanish, "period")).toBe("Día fijo");
    expect(provenanceDisplay(english, "period")).toBe("Fixed day");
    expect(provenanceDisplay(spanish, "rangeStart")).not.toBe(
      provenanceDisplay(english, "rangeStart"),
    );
  });
});

describe("report model safety", () => {
  it("rejects sources that are not explicitly synthetic", () => {
    const unsafeSnapshot = {
      ...createCurrentSnapshot(initialPatients),
      isSynthetic: false,
    } as unknown as CurrentSnapshot;
    const unsafeFixture = {
      ...structuredClone(dayHistoricalFixture),
      isSynthetic: false,
    } as unknown as HistoricalFixture;

    expect(() => buildSnapshotReport(unsafeSnapshot, "es", generatedAt)).toThrow(
      "Report source must be synthetic currentSnapshot",
    );
    expect(() => buildHistoricalReport(unsafeFixture, "en", generatedAt)).toThrow(
      "Report source must be synthetic historicalFixture",
    );
  });

  it("requires an explicit generation timestamp and never reads the real clock", () => {
    const clock = vi.spyOn(Date, "now").mockImplementation(() => {
      throw new Error("Report builders must not read the real clock");
    });

    expect(() =>
      buildSnapshotReport(createCurrentSnapshot(initialPatients), "es", generatedAt),
    ).not.toThrow();
    expect(() => buildHistoricalReport(dayHistoricalFixture, "en", generatedAt)).not.toThrow();
    expect(() =>
      buildSnapshotReport(createCurrentSnapshot(initialPatients), "es", "2026-09-02T15:45:00"),
    ).toThrow("valid ISO timestamp with an offset");
    clock.mockRestore();
  });
});

type AnyReport = ReturnType<typeof buildSnapshotReport>;

function summaryValue(report: AnyReport, code: string) {
  return report.summary.metrics.find((metric) => metric.code === code)?.value;
}

function summaryDisplay(report: AnyReport, code: string) {
  return report.summary.metrics.find((metric) => metric.code === code)?.displayValue;
}

function provenanceValue(report: AnyReport, code: string) {
  return report.provenance.details.find((field) => field.code === code)?.value;
}

function provenanceDisplay(report: AnyReport, code: string) {
  return report.provenance.details.find((field) => field.code === code)?.displayValue;
}

function section(report: AnyReport, code: string) {
  const result = report.sections.find((entry) => entry.code === code);
  if (!result) throw new Error(`Missing report section: ${code}`);
  return result;
}
