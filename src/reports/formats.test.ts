import { describe, expect, it } from "vitest";
import { dayHistoricalFixture } from "@/analytics/historicalFixtures";
import { serializeReportCsv } from "./csv";
import { buildHistoricalReport } from "./model";
import { createPdfArtifact } from "./pdf";

describe("shared report format content", () => {
  it("keeps the same provenance and summary metrics in CSV and PDF", async () => {
    const report = buildHistoricalReport(dayHistoricalFixture, "en", "2026-09-02T15:45:00-07:00");
    const csv = serializeReportCsv(report);
    const pdf = new TextDecoder("latin1").decode((await createPdfArtifact(report)).bytes);
    const sharedFields = [
      ...report.provenance.details.filter(
        (field) => !["anchorDate", "rangeStart", "rangeEndExclusive"].includes(field.code),
      ),
      ...report.summary.metrics,
    ];

    for (const field of sharedFields) {
      expect(csv, `CSV missing ${field.code}`).toContain(field.displayValue);
      expect(pdf, `PDF missing ${field.code}`).toContain(field.displayValue);
    }
  });
});
