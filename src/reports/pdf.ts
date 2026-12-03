import type { jsPDF as JsPdfDocument } from "jspdf";
import type { autoTable as AutoTableFunction } from "jspdf-autotable";
import { resources } from "@/i18n/resources";
import type { ReportModel, ReportSection } from "./model";

const pdfMimeType = "application/pdf";
const pageMargin = 14;
const tableTopMargin = 18;
const tableBottomMargin = 16;

export type PdfArtifact = {
  readonly blob: Blob;
  readonly bytes: Uint8Array;
  readonly fileName: string;
  readonly mimeType: typeof pdfMimeType;
  readonly pageCount: number;
};

export async function createPdfArtifact(report: ReportModel): Promise<PdfArtifact> {
  assertSyntheticReport(report);
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const document = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: false,
    putOnlyUsedFonts: true,
  });

  configureDocument(document, report);
  renderReport(document, autoTable, report);
  addPageChrome(document, report);

  const arrayBuffer = document.output("arraybuffer");
  const bytes = new Uint8Array(arrayBuffer);
  return {
    blob: new Blob([arrayBuffer], { type: pdfMimeType }),
    bytes,
    fileName: createPdfFileName(report),
    mimeType: pdfMimeType,
    pageCount: document.getNumberOfPages(),
  };
}

export function createPdfFileName(report: ReportModel): string {
  assertSyntheticReport(report);
  const locale = safeFileSegment(report.locale);
  if (report.provenance.source === "currentSnapshot") {
    return `medpriority-snapshot-${locale}-model-v${report.modelVersion}.pdf`;
  }

  const period = report.provenance.details.find((field) => field.code === "period")?.value;
  const periodCode = safeFileSegment(typeof period === "string" ? period : "historical");
  return `medpriority-history-${periodCode}-${locale}-fixture-v${report.provenance.fixtureVersion}-model-v${report.modelVersion}.pdf`;
}

function configureDocument(document: JsPdfDocument, report: ReportModel) {
  document.setLanguage(report.locale === "es" ? "es-ES" : "en-US");
  document.setCreationDate(new Date(report.generation.generatedAt));
  document.setProperties({
    title: report.title,
    subject: report.demoWarning,
    author: "MedPriority Demo",
    keywords: `synthetic,${report.provenance.source},${report.locale}`,
    creator: "MedPriority Demo",
  });
}

function renderReport(
  document: JsPdfDocument,
  autoTable: typeof AutoTableFunction,
  report: ReportModel,
) {
  const labels = resources[report.locale].reports;
  const pageWidth = document.internal.pageSize.getWidth();
  const textWidth = pageWidth - pageMargin * 2;
  let cursorY = 22;

  document.setFont("helvetica", "bold");
  document.setFontSize(18);
  document.setTextColor(17, 24, 39);
  cursorY = drawWrappedText(document, report.title, pageMargin, cursorY, textWidth, 7);

  document.setFont("helvetica", "bold");
  document.setFontSize(9);
  document.setTextColor(153, 27, 27);
  cursorY = drawWrappedText(document, report.demoWarning, pageMargin, cursorY + 2, textWidth, 4.5);

  document.setFont("helvetica", "normal");
  document.setFontSize(9);
  document.setTextColor(55, 65, 81);
  const language = `${labels.pdf.language}: ${labels.pdf.languages[report.locale]}`;
  const generation = `${report.generation.label}: ${report.generation.displayValue} UTC`;
  document.text(`${language} · ${generation}`, pageMargin, cursorY + 2);
  cursorY = drawWrappedText(
    document,
    report.generation.note,
    pageMargin,
    cursorY + 7,
    textWidth,
    4.5,
  );

  cursorY = renderSimpleTable(
    document,
    autoTable,
    labels.provenanceTitle,
    [labels.pdf.columns.field, labels.pdf.columns.value, labels.pdf.columns.unit],
    report.provenance.details.map((field) => [field.label, field.displayValue, field.unitLabel]),
    cursorY + 4,
  );
  cursorY = renderSimpleTable(
    document,
    autoTable,
    report.summary.title,
    [labels.pdf.columns.field, labels.pdf.columns.value, labels.pdf.columns.unit],
    report.summary.metrics.map((metric) => [metric.label, metric.displayValue, metric.unitLabel]),
    cursorY,
  );

  for (const section of report.sections) {
    cursorY = renderReportSection(document, autoTable, section, cursorY);
  }
}

function renderReportSection(
  document: JsPdfDocument,
  autoTable: typeof AutoTableFunction,
  section: ReportSection,
  cursorY: number,
) {
  const header = section.columns.map((column) =>
    column.unit === "text" ? column.label : `${column.label} (${column.unitLabel})`,
  );
  const body = section.rows.map((row) =>
    section.columns.map(
      (column) => row.cells.find((cell) => cell.columnCode === column.code)?.displayValue ?? "",
    ),
  );
  return renderSimpleTable(document, autoTable, section.title, header, body, cursorY);
}

function renderSimpleTable(
  document: JsPdfDocument,
  autoTable: typeof AutoTableFunction,
  title: string,
  header: string[],
  body: string[][],
  cursorY: number,
) {
  const pageHeight = document.internal.pageSize.getHeight();
  let startY = cursorY;
  if (startY > pageHeight - 30) {
    document.addPage();
    startY = tableTopMargin;
  }

  document.setFont("helvetica", "bold");
  document.setFontSize(11);
  document.setTextColor(17, 24, 39);
  document.text(title, pageMargin, startY);

  let finalY = startY + 6;
  autoTable(document, {
    startY: startY + 3,
    margin: {
      top: tableTopMargin,
      right: pageMargin,
      bottom: tableBottomMargin,
      left: pageMargin,
    },
    head: [header],
    body,
    theme: "grid",
    showHead: "everyPage",
    rowPageBreak: "avoid",
    styles: {
      font: "helvetica",
      fontSize: header.length > 6 ? 6.5 : 8,
      cellPadding: 2,
      overflow: "linebreak",
      valign: "top",
      textColor: [31, 41, 55],
      lineColor: [209, 213, 219],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [21, 94, 117],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [244, 247, 249] },
    didDrawPage: (data) => {
      finalY = data.cursor?.y ?? tableTopMargin;
    },
  });
  return finalY + 8;
}

function addPageChrome(document: JsPdfDocument, report: ReportModel) {
  const labels = resources[report.locale].reports.pdf;
  const pageCount = document.getNumberOfPages();
  const pageWidth = document.internal.pageSize.getWidth();
  const pageHeight = document.internal.pageSize.getHeight();

  for (let page = 1; page <= pageCount; page += 1) {
    document.setPage(page);
    document.setFont("helvetica", "normal");
    document.setFontSize(7);
    document.setTextColor(107, 114, 128);
    document.text(report.title, pageMargin, 8, { maxWidth: pageWidth - pageMargin * 2 });
    document.setDrawColor(209, 213, 219);
    document.line(pageMargin, pageHeight - 10, pageWidth - pageMargin, pageHeight - 10);
    document.text(labels.syntheticFooter, pageMargin, pageHeight - 6);
    document.text(
      `${labels.page} ${page} ${labels.pageOf} ${pageCount}`,
      pageWidth - pageMargin,
      pageHeight - 6,
      { align: "right" },
    );
  }
}

function drawWrappedText(
  document: JsPdfDocument,
  text: string,
  x: number,
  y: number,
  width: number,
  lineHeight: number,
) {
  const lines = document.splitTextToSize(text, width) as string[];
  document.text(lines, x, y);
  return y + lines.length * lineHeight;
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
    throw new Error("PDF reports require an explicitly synthetic report model");
  }
}
