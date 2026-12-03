import { describe, expect, it, vi } from "vitest";
import { dayHistoricalFixture } from "@/analytics/historicalFixtures";
import { createCurrentSnapshot } from "@/analytics/selectors";
import { initialPatients } from "@/demo/fixtures";
import { buildHistoricalReport, buildSnapshotReport, type ReportModel } from "./model";
import { createPdfArtifact, createPdfFileName } from "./pdf";

const generatedAt = "2026-09-02T15:45:00-07:00";

describe("report PDF generation", () => {
  it("creates a valid localized snapshot PDF with metadata and Spanish characters", async () => {
    const source = buildSnapshotReport(createCurrentSnapshot(initialPatients), "es", generatedAt);
    const report = structuredClone(source) as MutableReport;
    report.title = "¿Reporte español: á, é, í, ó, ú, ñ?";
    const artifact = await createPdfArtifact(report);
    const pdf = latin1(artifact.bytes);

    expect(latin1(artifact.bytes.slice(0, 5))).toBe("%PDF-");
    expect(pdf).toContain("/Type /Catalog");
    expect(pdf).toContain("/Title");
    expect(pdf).toContain("MedPriority Demo");
    expect(pdf).toContain("startxref");
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(artifact.bytes).toContain(0xbf);
    expect(artifact.bytes).toContain(0xf1);
    expect(artifact.pageCount).toBeGreaterThanOrEqual(1);
    expect(countPdfPages(pdf)).toBe(artifact.pageCount);
    expect(artifact.fileName).toBe("medpriority-snapshot-es-model-v1.pdf");
    expect(artifact.fileName).toMatch(/^[a-z0-9.-]+$/);
    expect(artifact.mimeType).toBe("application/pdf");
    expect(artifact.blob.type).toBe("application/pdf");
    expect(artifact.blob.size).toBe(artifact.bytes.byteLength);
  });

  it("paginates long historical tables and repeats their headers", async () => {
    const source = buildHistoricalReport(dayHistoricalFixture, "en", generatedAt);
    const report = structuredClone(source) as MutableReport;
    const series = report.sections.find((section) => section.code === "historicalSeries");
    const originalRows = series?.rows;
    if (!series || !originalRows || originalRows.length === 0) {
      throw new Error("Expected historical series rows");
    }
    series.rows = Array.from({ length: 120 }, (_, index) => ({
      ...structuredClone(originalRows[index % originalRows.length]),
      code: `long-bucket-${index + 1}`,
    }));

    const artifact = await createPdfArtifact(report);
    const pdf = latin1(artifact.bytes);

    expect(artifact.pageCount).toBeGreaterThan(2);
    expect(countPdfPages(pdf)).toBe(artifact.pageCount);
    expect((pdf.match(/Start/g) ?? []).length).toBeGreaterThan(1);
    expect(pdf).toContain("medpriority-history-day");
    expect(createPdfFileName(report)).toBe("medpriority-history-day-en-fixture-v1-model-v1.pdf");
  });

  it("uses only the shared report model and has no network or storage effects", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const storageSpy = vi.spyOn(Storage.prototype, "setItem");
    const report = buildHistoricalReport(dayHistoricalFixture, "es", generatedAt);

    await expect(createPdfArtifact(report)).resolves.toMatchObject({
      fileName: "medpriority-history-day-es-fixture-v1-model-v1.pdf",
      mimeType: "application/pdf",
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
    storageSpy.mockRestore();
  });

  it("rejects report models that are not explicitly synthetic", async () => {
    const report = buildSnapshotReport(createCurrentSnapshot(initialPatients), "en", generatedAt);
    const unsafe = { ...structuredClone(report), isSynthetic: false } as unknown as ReportModel;

    await expect(createPdfArtifact(unsafe)).rejects.toThrow(
      "PDF reports require an explicitly synthetic report model",
    );
  });
});

function latin1(bytes: Uint8Array) {
  return new TextDecoder("latin1").decode(bytes);
}

function countPdfPages(pdf: string) {
  return (pdf.match(/\/Type \/Page\b/g) ?? []).length;
}

type DeepMutable<Value> = Value extends readonly (infer Item)[]
  ? DeepMutable<Item>[]
  : Value extends object
    ? { -readonly [Key in keyof Value]: DeepMutable<Value[Key]> }
    : Value;

type MutableReport = DeepMutable<ReportModel>;
