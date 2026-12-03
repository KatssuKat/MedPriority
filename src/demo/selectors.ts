import type { DemoPatient, ZoneCode } from "./domain";

const deteriorationRank = { none: 0, watch: 1, active: 2 } as const;

export function filterAndSortPatients(
  patients: DemoPatient[],
  { query = "", zone = "all" }: { query?: string; zone?: "all" | ZoneCode } = {},
) {
  const normalizedQuery = query.trim().toLowerCase();
  return patients
    .filter((patient) => zone === "all" || patient.zone === zone)
    .filter((patient) => {
      if (!normalizedQuery) return true;
      return [patient.name, patient.id, patient.bay ?? ""].some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      );
    })
    .sort(
      (first, second) =>
        first.level - second.level ||
        deteriorationRank[second.deterioration] - deteriorationRank[first.deterioration] ||
        (second.waitMinutes ?? -1) - (first.waitMinutes ?? -1),
    );
}
