import { Member } from "./types";

export interface CsvParseResult {
  success: boolean;
  members: Member[];
  error?: string;
  rowCount: number;
}

// Column name synonyms for flexible matching
const COLUMN_MAP: Record<string, string[]> = {
  position_id: [
    "advanced position id",
    "advancedpositionid",
    "position_id",
    "positionid",
    "position id",
    "id",
  ],
  subassembly: [
    "subassembly",
    "sub-assembly name",
    "sub-assembly",
    "sub assembly",
    "subassembly name",
    "subassemblyname",
    "sub_assembly",
    "assembly",
    "assembly name",
  ],
  member_type: [
    "member_type",
    "membertype",
    "type",
    "member type",
    "member-type",
    "profile",
    "element_type",
  ],
  sequence: ["sequence", "seq", "seq_no", "seqno", "order", "position_order"],
};

function findColumnIndex(
  header: string[],
  synonyms: string[]
): number {
  for (const syn of synonyms) {
    const idx = header.findIndex(
      (h) => h.replace(/[^a-z0-9]/g, "") === syn.replace(/[^a-z0-9]/g, "")
    );
    if (idx !== -1) return idx;
  }
  return -1;
}

export function parseCsvContent(csvText: string): CsvParseResult {
  try {
    const lines = csvText.trim().split(/\r?\n/);
    if (lines.length < 2) {
      return {
        success: false,
        members: [],
        error: "CSV must have a header row and at least one data row.",
        rowCount: 0,
      };
    }

    const header = lines[0].split(",").map((h) => h.trim().toLowerCase());

    // Find column indices using flexible matching
    const posIdx = findColumnIndex(header, COLUMN_MAP.position_id);
    const subIdx = findColumnIndex(header, COLUMN_MAP.subassembly);
    const typeIdx = findColumnIndex(header, COLUMN_MAP.member_type);
    const seqIdx = findColumnIndex(header, COLUMN_MAP.sequence);

    // Build helpful error messages
    function synonymHint(synonyms: string[]): string {
      const examples = synonyms.slice(0, 3);
      return ` (e.g. "${examples.join('", "')}")`;
    }

    if (posIdx === -1) {
      return {
        success: false,
        members: [],
        error: `Could not find a position ID column.${synonymHint(COLUMN_MAP.position_id)}`,
        rowCount: 0,
      };
    }
    if (subIdx === -1) {
      return {
        success: false,
        members: [],
        error: `Could not find a sub-assembly column.${synonymHint(COLUMN_MAP.subassembly)}`,
        rowCount: 0,
      };
    }
    if (typeIdx === -1) {
      return {
        success: false,
        members: [],
        error: `Could not find a member type column.${synonymHint(COLUMN_MAP.member_type)}`,
        rowCount: 0,
      };
    }

    const hasSequence = seqIdx !== -1;

    const members: Member[] = [];
    const seenIds = new Set<string>();
    // Track which sub-assembly the current row belongs to for auto-sequencing
    let lastSubAssembly = "";
    let currentSequence = 0;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const cols = parseCsvLine(line);
      const maxCol = Math.max(posIdx, subIdx, typeIdx);
      if (cols.length <= maxCol) continue;

      const positionId = cols[posIdx].trim();
      if (!positionId) continue;

      if (seenIds.has(positionId)) continue;
      seenIds.add(positionId);

      const subAssembly = cols[subIdx].trim();
      const memberType = cols[typeIdx].trim().toUpperCase();

      // Auto-sequence: reset counter when sub-assembly changes
      if (hasSequence) {
        const seq = parseInt(cols[seqIdx].trim(), 10);
        currentSequence = isNaN(seq) ? 0 : seq;
      } else {
        // Auto-generate sequence within each sub-assembly
        if (subAssembly !== lastSubAssembly) {
          currentSequence = 1;
          lastSubAssembly = subAssembly;
        } else {
          currentSequence++;
        }
      }

      members.push({
        positionId,
        subAssembly,
        memberType,
        sequence: currentSequence,
        found: false,
      });
    }

    if (members.length === 0) {
      return {
        success: false,
        members: [],
        error: "No valid rows found in CSV.",
        rowCount: 0,
      };
    }

    return { success: true, members, rowCount: members.length };
  } catch (e) {
    return {
      success: false,
      members: [],
      error: e instanceof Error ? e.message : "Unknown CSV parsing error",
      rowCount: 0,
    };
  }
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}