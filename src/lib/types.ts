export interface Member {
  positionId: string;
  subAssembly: string;
  memberType: string;
  sequence: number;
  found: boolean;
}

export interface SubAssemblySummary {
  subAssembly: string;
  required: number;
  found: number;
}

export interface AppData {
  members: Member[];
  csvFileName: string | null;
  uploadedAt: string | null;
}