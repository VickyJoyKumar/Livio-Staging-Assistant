import { Member, SubAssemblySummary, AppData } from "./types";

const STORAGE_KEY = "livio-staging-data";

export function loadAppData(): AppData {
  if (typeof window === "undefined") {
    return { members: [], csvFileName: null, uploadedAt: null };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { members: [], csvFileName: null, uploadedAt: null };
    return JSON.parse(raw) as AppData;
  } catch {
    return { members: [], csvFileName: null, uploadedAt: null };
  }
}

export function saveAppData(data: AppData): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function getMemberById(positionId: string): Member | undefined {
  const data = loadAppData();
  return data.members.find(
    (m) => m.positionId.trim() === positionId.trim()
  );
}

export function markMemberFound(positionId: string): boolean {
  const data = loadAppData();
  const member = data.members.find(
    (m) => m.positionId.trim() === positionId.trim()
  );
  if (!member || member.found) return false;
  member.found = true;
  saveAppData(data);
  return true;
}

export function getSubAssemblySummaries(): SubAssemblySummary[] {
  const data = loadAppData();
  const map = new Map<string, { required: number; found: number }>();

  for (const m of data.members) {
    const entry = map.get(m.subAssembly);
    if (entry) {
      entry.required++;
      if (m.found) entry.found++;
    } else {
      map.set(m.subAssembly, {
        required: 1,
        found: m.found ? 1 : 0,
      });
    }
  }

  return Array.from(map.entries())
    .map(([subAssembly, stats]) => ({
      subAssembly,
      required: stats.required,
      found: stats.found,
    }))
    .sort((a, b) => a.subAssembly.localeCompare(b.subAssembly));
}

export function getMemberCount(): number {
  return loadAppData().members.length;
}

export function getFoundCount(): number {
  return loadAppData().members.filter((m) => m.found).length;
}

export function clearAllData(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}