import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { DemoDataProvider, useDemoData } from "@/demo/DemoDataProvider";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { Triage } from "@/routes/triage";

vi.mock("@/components/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

function renderTriage(children: ReactNode = <Triage patientId="DEMO-0001" />) {
  return render(
    <LocaleProvider locale="es">
      <DemoDataProvider>{children}</DemoDataProvider>
    </LocaleProvider>,
  );
}

function AcknowledgementHarness() {
  const { acknowledgeAlerts } = useDemoData();
  return (
    <>
      <button type="button" onClick={acknowledgeAlerts}>
        Reconocer fixtures
      </button>
      <Triage patientId="DEMO-0001" />
    </>
  );
}

describe("Triage", () => {
  it("shows synthetic provenance and an accessible reasoning disclosure", async () => {
    const user = userEvent.setup();
    renderTriage();

    expect(screen.getAllByText(/Fuente sintética:/)).toHaveLength(3);
    expect(screen.getByText(/fixture predefinido de signos vitales/)).toBeInTheDocument();
    expect(screen.getByText(/fixture ilustrativo de ECG/)).toBeInTheDocument();
    expect(screen.getByText(/fixture predefinido de triaje/)).toBeInTheDocument();

    const toggle = screen.getByRole("button", { name: "Ver cómo se elaboró el ejemplo" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("heading", { name: "Cómo se elaboró este ejemplo" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Explicación predefinida" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Entradas sintéticas mostradas" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Limitaciones" })).toBeVisible();
    expect(screen.getAllByText("Dolor de pecho irradiado")).toHaveLength(2);
    expect(screen.getByText(/Síntomas codificados: Dolor de pecho, Falta de aire/)).toBeVisible();
    expect(screen.getByText("6 signos vitales sintéticos")).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("hides acknowledged alerts and records the fictional actor", async () => {
    const user = userEvent.setup();
    renderTriage(<AcknowledgementHarness />);
    expect(screen.getByText("Escenario de alerta crítica simulado")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Reconocer fixtures" }));

    expect(screen.queryByText("Escenario de alerta crítica simulado")).not.toBeInTheDocument();
    expect(screen.getByText("Actor ficticio: Usuario de demostración")).toBeVisible();
  });
});
