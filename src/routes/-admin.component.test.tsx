import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAnalytics } from "@/components/AdminAnalytics";
import { DemoDataProvider, useDemoData } from "@/demo/DemoDataProvider";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { createCsvArtifact } from "@/reports/csv";
import { downloadArtifact } from "@/reports/download";
import { createPdfArtifact } from "@/reports/pdf";

vi.mock("@/components/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/reports/csv", () => ({ createCsvArtifact: vi.fn() }));
vi.mock("@/reports/pdf", () => ({ createPdfArtifact: vi.fn() }));
vi.mock("@/reports/download", () => ({ downloadArtifact: vi.fn() }));

const csvArtifact = {
  blob: new Blob(["csv"]),
  fileName: "medpriority-snapshot-es-model-v1.csv",
  mimeType: "text/csv;charset=utf-8" as const,
};
const pdfArtifact = {
  blob: new Blob(["pdf"]),
  bytes: new Uint8Array([37, 80, 68, 70]),
  fileName: "medpriority-history-month-en-fixture-v1-model-v1.pdf",
  mimeType: "application/pdf" as const,
  pageCount: 1,
};

beforeEach(() => {
  vi.mocked(createCsvArtifact).mockReset().mockReturnValue(csvArtifact);
  vi.mocked(createPdfArtifact).mockReset().mockResolvedValue(pdfArtifact);
  vi.mocked(downloadArtifact).mockReset();
});

function AdminHarness() {
  const { addSamplePatient } = useDemoData();
  return (
    <>
      <button type="button" onClick={addSamplePatient}>
        Add local scenario
      </button>
      <AdminAnalytics />
    </>
  );
}

function renderAdmin(locale: "es" | "en", children: ReactNode = <AdminAnalytics />) {
  return render(
    <LocaleProvider locale={locale}>
      <DemoDataProvider>{children}</DemoDataProvider>
    </LocaleProvider>,
  );
}

function kpi(label: string) {
  const article = screen
    .getAllByText(label)
    .map((element) => element.closest("article"))
    .find((element) => element !== null);
  if (!article) throw new Error(`Missing KPI article for ${label}`);
  return within(article);
}

describe("Admin analytics", () => {
  it("keeps the current snapshot stable while changing the historical fixture", async () => {
    const user = userEvent.setup();
    renderAdmin("es");

    expect(
      screen.getByRole("heading", { name: "Snapshot sintético actual de la sesión" }),
    ).toBeVisible();
    expect(screen.getByRole("heading", { name: "Período histórico sintético" })).toBeVisible();
    expect(kpi("Pacientes presentes").getByText("10")).toBeVisible();
    expect(kpi("Llegadas históricas").getByText("22")).toBeVisible();
    expect(screen.getByText("medpriority-history-day")).toBeVisible();

    await user.selectOptions(screen.getByLabelText("Período histórico"), "month");

    expect(kpi("Pacientes presentes").getByText("10")).toBeVisible();
    expect(kpi("Llegadas históricas").getByText("699")).toBeVisible();
    expect(screen.getByText("medpriority-history-month")).toBeVisible();
    expect(
      screen.getByRole("status", {
        name: "",
      }),
    ).toHaveTextContent("El snapshot actual no se modificó");
  });

  it("updates the snapshot without changing historical metrics", async () => {
    const user = userEvent.setup();
    renderAdmin("es", <AdminHarness />);

    expect(kpi("Pacientes presentes").getByText("10")).toBeVisible();
    expect(kpi("Llegadas históricas").getByText("22")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Add local scenario" }));

    expect(kpi("Pacientes presentes").getByText("11")).toBeVisible();
    expect(kpi("Llegadas históricas").getByText("22")).toBeVisible();
  });

  it("renders English provenance, units, and accessible data tables", () => {
    renderAdmin("en");

    expect(screen.getByText("Source: currentSnapshot")).toBeVisible();
    expect(screen.getByText("Source: historicalFixture")).toBeVisible();
    expect(screen.getByText("America/Los_Angeles")).toBeVisible();
    expect(screen.getByText("(exclusive end)", { exact: false })).toBeVisible();
    expect(
      screen.getByRole("table", { name: "Equivalent table of historical arrivals and discharges" }),
    ).toBeVisible();
    expect(
      screen.getByRole("table", { name: "Equivalent table of historical wait" }),
    ).toBeVisible();
    expect(screen.queryByText("Patients attended")).not.toBeInTheDocument();
  });

  it("captures the current snapshot and starts a real CSV download", async () => {
    const user = userEvent.setup();
    renderAdmin("es");

    expect(screen.getByRole("heading", { name: "Centro de reportes" })).toBeVisible();
    expect(screen.getByLabelText("Fuente del reporte")).toHaveValue("currentSnapshot");
    expect(screen.queryByText("Simular exportación PDF")).not.toBeInTheDocument();
    expect(screen.queryByText("Simular ver todos")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Descargar CSV" }));

    expect(createCsvArtifact).toHaveBeenCalledOnce();
    const report = vi.mocked(createCsvArtifact).mock.calls[0]?.[0];
    expect(report).toMatchObject({
      kind: "snapshot",
      locale: "es",
      provenance: { source: "currentSnapshot" },
    });
    expect(report?.summary.metrics.find((metric) => metric.code === "patientsPresent")?.value).toBe(
      10,
    );
    expect(downloadArtifact).toHaveBeenCalledWith(csvArtifact);
    expect(screen.getByRole("status")).toHaveTextContent(csvArtifact.fileName);
  });

  it("uses the selected historical fixture for an English PDF", async () => {
    const user = userEvent.setup();
    renderAdmin("en");

    await user.selectOptions(screen.getByLabelText("Historical period"), "month");
    await user.selectOptions(screen.getByLabelText("Report source"), "historicalFixture");
    await user.click(screen.getByRole("button", { name: "Download PDF" }));

    await waitFor(() => expect(createPdfArtifact).toHaveBeenCalledOnce());
    const report = vi.mocked(createPdfArtifact).mock.calls[0]?.[0];
    expect(report).toMatchObject({
      kind: "historical",
      locale: "en",
      provenance: {
        source: "historicalFixture",
        fixtureId: "medpriority-history-month",
      },
    });
    expect(downloadArtifact).toHaveBeenCalledWith(pdfArtifact);
    expect(screen.getAllByRole("status").at(-1)).toHaveTextContent(pdfArtifact.fileName);
  });

  it("announces generation before success and supports retry after an error", async () => {
    const user = userEvent.setup();
    let resolvePdf: ((artifact: typeof pdfArtifact) => void) | undefined;
    vi.mocked(createPdfArtifact).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolvePdf = resolve;
        }),
    );
    renderAdmin("en");

    await user.click(screen.getByRole("button", { name: "Download PDF" }));
    expect(screen.getByRole("status")).toHaveTextContent("Generating the PDF file locally");
    expect(downloadArtifact).not.toHaveBeenCalled();

    resolvePdf?.(pdfArtifact);
    await waitFor(() => expect(downloadArtifact).toHaveBeenCalledWith(pdfArtifact));
    expect(screen.getByRole("status")).toHaveTextContent(pdfArtifact.fileName);

    vi.mocked(createPdfArtifact).mockRejectedValueOnce(new Error("PDF failed"));
    await user.click(screen.getByRole("button", { name: "Download PDF" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be generated");

    vi.mocked(createPdfArtifact).mockResolvedValueOnce(pdfArtifact);
    await user.click(screen.getByRole("button", { name: "Retry PDF" }));
    await waitFor(() => expect(vi.mocked(downloadArtifact)).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(pdfArtifact.fileName);
  });
});
