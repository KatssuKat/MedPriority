import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { selectSnapshotMetrics } from "@/analytics/selectors";
import { DemoDataProvider, useDemoData } from "./DemoDataProvider";
import { initialPatients } from "./fixtures";
import { demoPatientStorageKey, serializeDemoData } from "./repository";

function SnapshotProbe() {
  const { currentSnapshot, addKioskScenario, addSamplePatient, acknowledgeAlerts, overrideEsi } =
    useDemoData();
  const metrics = selectSnapshotMetrics(currentSnapshot);
  const level2Count = metrics.esiDistribution.find((entry) => entry.level === 2)?.count ?? 0;

  return (
    <div>
      <output data-testid="snapshot">
        {JSON.stringify({
          present: metrics.presentCount,
          alerts: metrics.activeAlertCount,
          level2: level2Count,
          decisions: currentSnapshot.decisions.length,
        })}
      </output>
      <button type="button" onClick={acknowledgeAlerts}>
        acknowledge
      </button>
      <button type="button" onClick={addSamplePatient}>
        add sample
      </button>
      <button type="button" onClick={() => addKioskScenario({ symptoms: ["fever"], pain: 2 })}>
        add kiosk
      </button>
      <button type="button" onClick={() => overrideEsi("DEMO-0009", 2, "Demo reassessment")}>
        override ESI
      </button>
    </div>
  );
}

function snapshotState() {
  return JSON.parse(screen.getByTestId("snapshot").textContent ?? "{}") as {
    present: number;
    alerts: number;
    level2: number;
    decisions: number;
  };
}

describe("DemoDataProvider current snapshot", () => {
  it("updates after patient creation, alert acknowledgement, and ESI changes", async () => {
    const user = userEvent.setup();
    render(
      <DemoDataProvider>
        <SnapshotProbe />
      </DemoDataProvider>,
    );

    expect(snapshotState()).toEqual({ present: 10, alerts: 2, level2: 3, decisions: 0 });

    await user.click(screen.getByRole("button", { name: "acknowledge" }));
    expect(snapshotState()).toEqual({ present: 10, alerts: 0, level2: 3, decisions: 2 });

    await user.click(screen.getByRole("button", { name: "add sample" }));
    await user.click(screen.getByRole("button", { name: "add kiosk" }));
    expect(snapshotState()).toMatchObject({ present: 12 });

    await user.click(screen.getByRole("button", { name: "override ESI" }));
    expect(snapshotState()).toEqual({ present: 12, alerts: 0, level2: 4, decisions: 3 });
  });

  it("refreshes the snapshot when synthetic state is restored", async () => {
    const criticalPatient = initialPatients[0];
    const patients = initialPatients.map((patient) =>
      patient.id === "DEMO-0009" ? { ...patient, level: 2 as const } : patient,
    );
    const decisions = [
      {
        id: "DEC-ABC12345",
        patientId: criticalPatient.id,
        episodeId: criticalPatient.episode.id,
        occurredAt: "2026-08-01T15:00:00.000Z",
        type: "acknowledgeAlert" as const,
        alertCode: "critical" as const,
        actorCode: "demoUser" as const,
      },
    ];
    window.localStorage.setItem(
      demoPatientStorageKey,
      serializeDemoData({ patients, decisions }, Date.now() - 1),
    );

    render(
      <DemoDataProvider>
        <SnapshotProbe />
      </DemoDataProvider>,
    );

    await waitFor(() => {
      expect(snapshotState()).toEqual({ present: 10, alerts: 1, level2: 4, decisions: 1 });
    });
  });
});
