import { describe, expect, it, vi } from "vitest";
import { initialPatients } from "@/demo/fixtures";
import { parseHistoricalFixture } from "./contracts";
import { dayHistoricalFixture, weekHistoricalFixture } from "./historicalFixtures";
import { createCurrentSnapshot, selectHistoricalMetrics, selectSnapshotMetrics } from "./selectors";

describe("current snapshot selectors", () => {
  it("derives current capacity, wait, ESI, zones, and alerts from one snapshot", () => {
    const metrics = selectSnapshotMetrics(createCurrentSnapshot(initialPatients));

    expect(metrics).toMatchObject({
      source: "currentSnapshot",
      isSynthetic: true,
      presentCount: 10,
      criticalCount: 2,
      activeAlertCount: 2,
      waitObservationCount: 9,
      totalCapacity: 32,
      availableCapacity: 22,
      overCapacity: 0,
      saturation: 0.3125,
    });
    expect(metrics.averageWaitMinutes).toBeCloseTo(17.78, 2);
    expect(metrics.esiDistribution.map(({ level, count }) => [level, count])).toEqual([
      [1, 1],
      [2, 3],
      [3, 2],
      [4, 2],
      [5, 2],
    ]);
    expect(metrics.esiDistribution.reduce((total, entry) => total + entry.proportion, 0)).toBe(1);
    expect(metrics.zoneOccupancy).toEqual([
      {
        zone: "resuscitation",
        count: 2,
        capacity: 4,
        availableCapacity: 2,
        overCapacity: 0,
        saturation: 0.5,
      },
      {
        zone: "trauma",
        count: 6,
        capacity: 20,
        availableCapacity: 14,
        overCapacity: 0,
        saturation: 0.3,
      },
      {
        zone: "pediatrics",
        count: 2,
        capacity: 8,
        availableCapacity: 6,
        overCapacity: 0,
        saturation: 0.25,
      },
    ]);
  });

  it("defines empty and unknown-wait snapshots without inventing an average", () => {
    const empty = selectSnapshotMetrics(createCurrentSnapshot([]));
    const unknownWait = selectSnapshotMetrics(
      createCurrentSnapshot([{ ...initialPatients[0], waitMinutes: null }]),
    );

    expect(empty).toMatchObject({
      presentCount: 0,
      averageWaitMinutes: null,
      waitObservationCount: 0,
      availableCapacity: 32,
      saturation: 0,
    });
    expect(empty.esiDistribution.every((entry) => entry.proportion === 0)).toBe(true);
    expect(unknownWait.averageWaitMinutes).toBeNull();
    expect(unknownWait.waitObservationCount).toBe(0);
  });

  it("reports over-capacity counts and saturation above one", () => {
    const resuscitationPatients = Array.from({ length: 5 }, (_, index) => ({
      ...initialPatients[0],
      id: `DEMO-OVER-${index}`,
      episode: { ...initialPatients[0].episode, id: `EP-DEMO-OVER-${index}` },
    }));
    const metrics = selectSnapshotMetrics(
      createCurrentSnapshot(resuscitationPatients),
      "resuscitation",
    );

    expect(metrics).toMatchObject({
      presentCount: 5,
      totalCapacity: 4,
      availableCapacity: 0,
      overCapacity: 1,
      saturation: 1.25,
    });
    expect(metrics.zoneOccupancy[0]).toMatchObject({ overCapacity: 1, saturation: 1.25 });
  });

  it("applies a selected zone to both the patient cohort and its capacity", () => {
    const metrics = selectSnapshotMetrics(createCurrentSnapshot(initialPatients), "pediatrics");

    expect(metrics).toMatchObject({
      presentCount: 2,
      criticalCount: 0,
      averageWaitMinutes: 30,
      totalCapacity: 8,
      availableCapacity: 6,
      saturation: 0.25,
    });
    expect(metrics.esiDistribution.map(({ count }) => count)).toEqual([0, 0, 1, 0, 1]);
  });

  it("reflects ESI decisions and alert acknowledgements from snapshot state", () => {
    const criticalPatient = initialPatients[0];
    const changedPatients = initialPatients.map((patient) =>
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
    const metrics = selectSnapshotMetrics(createCurrentSnapshot(changedPatients, decisions));

    expect(metrics.activeAlertCount).toBe(1);
    expect(metrics.esiDistribution.find((entry) => entry.level === 2)?.count).toBe(4);
    expect(metrics.esiDistribution.find((entry) => entry.level === 5)?.count).toBe(1);
  });
});

describe("historical fixture selectors", () => {
  it("derives totals, bucket series, and weighted wait only from the selected fixture", () => {
    const metrics = selectHistoricalMetrics(dayHistoricalFixture);

    expect(metrics.totals.current).toMatchObject({
      arrivals: 22,
      discharges: 19,
      criticalCases: 3,
      waitMinutesTotal: 352,
      waitObservationCount: 22,
      averageWaitMinutes: 16,
    });
    expect(metrics.totals.previous.averageWaitMinutes).toBeCloseTo(282 / 19, 6);
    expect(metrics.series.current[0]).toMatchObject({
      arrivals: 3,
      averageWaitMinutes: 38 / 3,
    });
    expect(metrics.totals.current.averageWaitMinutes).not.toBe(
      metrics.series.current.reduce(
        (total, bucket) => total + (bucket.averageWaitMinutes ?? 0),
        0,
      ) / metrics.series.current.length,
    );
  });

  it("separates trend direction from operational impact", () => {
    const comparisons = selectHistoricalMetrics(dayHistoricalFixture).comparisons;

    expect(comparisons.arrivals).toMatchObject({ direction: "up", impact: "neutral" });
    expect(comparisons.discharges).toMatchObject({ direction: "up", impact: "positive" });
    expect(comparisons.criticalCases).toMatchObject({ direction: "flat", impact: "neutral" });
    expect(comparisons.averageWaitMinutes).toMatchObject({
      direction: "up",
      impact: "negative",
    });
  });

  it("keeps an unknown historical wait explicit when there are no observations", () => {
    const fixture = structuredClone(dayHistoricalFixture) as MutableFixture;
    for (const bucket of fixture.data.current.buckets) {
      bucket.waitMinutesTotal = 0;
      bucket.waitObservationCount = 0;
    }
    const parsed = parseHistoricalFixture(fixture);
    if (!parsed) throw new Error("Expected a valid no-wait fixture");

    const metrics = selectHistoricalMetrics(parsed);
    expect(metrics.totals.current.averageWaitMinutes).toBeNull();
    expect(metrics.comparisons.averageWaitMinutes).toMatchObject({
      direction: "flat",
      impact: "neutral",
      comparable: false,
    });
  });

  it("does not mutate snapshot state when changing periods or fixtures when snapshot changes", () => {
    const snapshot = createCurrentSnapshot(initialPatients);
    const snapshotBefore = structuredClone(snapshot);
    const dayBefore = JSON.stringify(dayHistoricalFixture);
    const weekBefore = JSON.stringify(weekHistoricalFixture);

    selectHistoricalMetrics(dayHistoricalFixture);
    selectHistoricalMetrics(weekHistoricalFixture);
    expect(snapshot).toEqual(snapshotBefore);

    selectSnapshotMetrics(
      createCurrentSnapshot([...initialPatients, { ...initialPatients[0], id: "DEMO-COPY" }]),
    );
    expect(JSON.stringify(dayHistoricalFixture)).toBe(dayBefore);
    expect(JSON.stringify(weekHistoricalFixture)).toBe(weekBefore);
  });

  it("does not read the real clock while deriving snapshot or historical metrics", () => {
    const clock = vi.spyOn(Date, "now").mockImplementation(() => {
      throw new Error("Selectors must not read the real clock");
    });

    expect(() => selectSnapshotMetrics(createCurrentSnapshot(initialPatients))).not.toThrow();
    expect(() => selectHistoricalMetrics(dayHistoricalFixture)).not.toThrow();
    clock.mockRestore();
  });
});

type DeepMutable<Value> = Value extends readonly (infer Item)[]
  ? DeepMutable<Item>[]
  : Value extends object
    ? { -readonly [Key in keyof Value]: DeepMutable<Value[Key]> }
    : Value;

type MutableFixture = DeepMutable<typeof dayHistoricalFixture>;
