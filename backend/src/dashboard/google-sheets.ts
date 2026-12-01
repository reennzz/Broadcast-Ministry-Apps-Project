import { BadGatewayException } from '@nestjs/common';
import { Location, Role, Site } from '@prisma/client';
import ExcelJS from 'exceljs';

export const DEFAULT_SPREADSHEET_ID =
  '163eEY1WRIvcwsvr7DDpuqdsqlmQDAnqkM7d3Gvu_x24';

export type SheetMember = {
  fullName: string;
  nickname: string;
  location: Location;
  canCamper: boolean;
  canSwitcher: boolean;
  isPic: boolean;
};

export type SheetSlot = {
  date: string;
  site: Site;
  role: Role;
  position: 1 | 2;
  nickname: string;
};

export type SheetScheduleBlock = {
  date: string;
  lit: Record<Site, boolean>;
  slots: SheetSlot[];
  links: Record<Site, string>;
};

export type SheetDuty = {
  nickname: string;
  date: string;
};

export type SheetGear = {
  name: string;
  description: string;
  serialNumber: string;
};

export type ParsedSpreadsheetData = {
  members: SheetMember[];
  scheduleBlocks: SheetScheduleBlock[];
  duties: SheetDuty[];
  extraDuties: SheetDuty[];
  gear: SheetGear[];
};

const ROLE_ROWS: { offset: number; barat: Role; utara: Role }[] = [
  { offset: 1, barat: 'PIC', utara: 'PIC' },
  { offset: 2, barat: 'MOVING_CAM', utara: 'MOVING_CAM' },
  { offset: 3, barat: 'RIGHT_CAM', utara: 'WIDE_CAM' },
  { offset: 4, barat: 'CENTRE_CAM', utara: 'CENTRE_CAM' },
  { offset: 5, barat: 'SWITCHER', utara: 'SWITCHER' },
];

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  january: 1,
  januari: 1,
  feb: 2,
  february: 2,
  februari: 2,
  mar: 3,
  march: 3,
  maret: 3,
  apr: 4,
  april: 4,
  may: 5,
  mei: 5,
  jun: 6,
  june: 6,
  juni: 6,
  jul: 7,
  july: 7,
  juli: 7,
  aug: 8,
  august: 8,
  agu: 8,
  agustus: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  okt: 10,
  oktober: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
  des: 12,
  desember: 12,
};

const FORMULA_ERROR_RE = /^#(N\/A|VALUE!|REF!|DIV\/0!|NAME\?|NUM!|NULL!|ERROR!)$/i;

export function norm(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function extractSpreadsheetId(input?: string): string {
  const trimmed = input?.trim();
  if (!trimmed) return DEFAULT_SPREADSHEET_ID;
  const match = /\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/.exec(trimmed);
  return match ? match[1] : trimmed;
}

function toValidIsoDate(year: number, month: number, day: number): string | null {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseFlexibleDate(raw: string): string | null {
  const cleaned = raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned || FORMULA_ERROR_RE.test(cleaned)) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleaned);
  if (isoMatch) {
    return toValidIsoDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3]),
    );
  }

  const dmyTextMatch = /^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{2}|\d{4})$/.exec(cleaned);
  if (dmyTextMatch) {
    const day = Number(dmyTextMatch[1]);
    const month = MONTH_MAP[dmyTextMatch[2].toLowerCase()];
    const rawYear = Number(dmyTextMatch[3]);
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    if (month) return toValidIsoDate(year, month, day);
  }

  const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(cleaned);
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    const rawYear = Number(slashMatch[3]);
    const year = rawYear < 100 ? 2000 + rawYear : rawYear;
    return toValidIsoDate(year, first, second) ?? toValidIsoDate(year, second, first);
  }

  return null;
}

export function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return FORMULA_ERROR_RE.test(trimmed) ? '' : trimmed;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value instanceof Date) return '';
  if (typeof value === 'object') {
    if ('error' in value) return '';
    if ('richText' in value && Array.isArray(value.richText)) {
      const joined = value.richText.map((part) => part.text).join('').trim();
      return FORMULA_ERROR_RE.test(joined) ? '' : joined;
    }
    if ('text' in value && typeof value.text === 'string') {
      const trimmed = value.text.trim();
      return FORMULA_ERROR_RE.test(trimmed) ? '' : trimmed;
    }
    if ('result' in value && value.result !== undefined) {
      return cellText(value.result as ExcelJS.CellValue);
    }
  }
  return '';
}

function directCellDate(value: ExcelJS.CellValue): string | null {
  if (value == null) return null;
  if (value instanceof Date) {
    return toValidIsoDate(
      value.getUTCFullYear(),
      value.getUTCMonth() + 1,
      value.getUTCDate(),
    );
  }
  if (typeof value === 'string') {
    return parseFlexibleDate(value);
  }
  if (typeof value === 'object' && 'result' in value && value.result != null) {
    return directCellDate(value.result as ExcelJS.CellValue);
  }
  return null;
}

function colLettersToNumber(letters: string): number {
  let col = 0;
  for (const ch of letters.toUpperCase()) {
    col = col * 26 + (ch.charCodeAt(0) - 64);
  }
  return col;
}

function numberToColLetters(num: number): string {
  let n = num;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function parseCellAddress(addr: string): { row: number; col: number } | null {
  const match = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(addr.trim());
  if (!match) return null;
  return {
    col: colLettersToNumber(match[1]),
    row: Number(match[2]),
  };
}

function shiftFormula(
  formula: string,
  rowDelta: number,
  colDelta: number,
): string {
  return formula.replace(
    /(\$?)([A-Z]{1,3})(\$?)(\d+)/g,
    (full, colAbs: string, colStr: string, rowAbs: string, rowStr: string) => {
      const nextCol = colAbs
        ? colStr
        : numberToColLetters(Math.max(1, colLettersToNumber(colStr) + colDelta));
      const nextRow = rowAbs
        ? rowStr
        : String(Math.max(1, Number(rowStr) + rowDelta));
      return `${colAbs}${nextCol}${rowAbs}${nextRow}`;
    },
  );
}

function effectiveFormula(
  sheet: ExcelJS.Worksheet,
  row: number,
  col: number,
): string | null {
  const raw = sheet.getRow(row).getCell(col).value;
  if (!raw || typeof raw !== 'object') return null;
  if ('formula' in raw && typeof raw.formula === 'string') {
    return raw.formula;
  }
  if ('sharedFormula' in raw && typeof raw.sharedFormula === 'string') {
    const master = parseCellAddress(raw.sharedFormula);
    if (!master) return null;
    const masterVal = sheet.getRow(master.row).getCell(master.col).value;
    if (
      masterVal &&
      typeof masterVal === 'object' &&
      'formula' in masterVal &&
      typeof masterVal.formula === 'string'
    ) {
      return shiftFormula(
        masterVal.formula,
        row - master.row,
        col - master.col,
      );
    }
  }
  return null;
}

function addDaysIso(iso: string, days: number): string | null {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return toValidIsoDate(
    dt.getUTCFullYear(),
    dt.getUTCMonth() + 1,
    dt.getUTCDate(),
  );
}

export function resolveWorksheetCellDate(
  sheet: ExcelJS.Worksheet,
  row: number,
  col: number,
  depth = 0,
): string | null {
  const val = sheet.getRow(row).getCell(col).value;
  const direct = directCellDate(val);
  if (direct) return direct;
  if (depth >= 6) return null;

  const formula = effectiveFormula(sheet, row, col);
  if (!formula) return null;

  const offsetMatch = /^\s*\$?([A-Z]{1,3})\$?(\d+)\s*([+-])\s*(\d+)\s*$/i.exec(
    formula,
  );
  if (offsetMatch) {
    const baseDate = resolveWorksheetCellDate(
      sheet,
      Number(offsetMatch[2]),
      colLettersToNumber(offsetMatch[1]),
      depth + 1,
    );
    if (baseDate) {
      const delta =
        (offsetMatch[3] === '-' ? -1 : 1) * Number(offsetMatch[4]);
      return addDaysIso(baseDate, delta);
    }
  }

  const refRegex = /(?<![A-Z0-9_!])\$?([A-Z]{1,3})\$?(\d+)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = refRegex.exec(formula)) !== null) {
    const targetCol = colLettersToNumber(match[1]);
    const targetRow = Number(match[2]);
    if (targetRow === row && targetCol === col) continue;
    const resolved = resolveWorksheetCellDate(
      sheet,
      targetRow,
      targetCol,
      depth + 1,
    );
    if (resolved) return resolved;
  }

  return null;
}

export function hasLitMarker(raw: string): boolean {
  return /\bLIT\b/i.test(raw);
}

export function resolveWorksheetCellLit(
  sheet: ExcelJS.Worksheet,
  row: number,
  col: number,
  depth = 0,
): boolean {
  const val = sheet.getRow(row).getCell(col).value;
  if (hasLitMarker(cellText(val))) return true;
  if (depth >= 6) return false;

  const formula = effectiveFormula(sheet, row, col);
  if (!formula) return false;

  const ifRegex =
    /IF\(\s*(\$?[A-Z]{1,3}\$?\d+)\s*=\s*"([^"]*)"\s*,\s*"([^"]*)"(?:\s*,\s*"([^"]*)")?\s*\)/gi;
  let ifMatch: RegExpExecArray | null;
  let hadIf = false;
  while ((ifMatch = ifRegex.exec(formula)) !== null) {
    hadIf = true;
    const addr = parseCellAddress(ifMatch[1]);
    if (!addr) continue;
    const actual = norm(
      cellText(sheet.getRow(addr.row).getCell(addr.col).value),
    );
    const expected = norm(ifMatch[2]);
    const chosen = actual === expected ? ifMatch[3] : (ifMatch[4] ?? '');
    if (hasLitMarker(chosen)) return true;
  }
  if (hadIf) {
    const stripped = formula.replace(ifRegex, ' ');
    return hasLitMarker(stripped);
  }

  if (hasLitMarker(formula)) return true;

  const refRegex = /(?<![A-Z0-9_!])\$?([A-Z]{1,3})\$?(\d+)\b/gi;
  let match: RegExpExecArray | null;
  while ((match = refRegex.exec(formula)) !== null) {
    const targetCol = colLettersToNumber(match[1]);
    const targetRow = Number(match[2]);
    if (targetRow === row && targetCol === col) continue;
    if (resolveWorksheetCellLit(sheet, targetRow, targetCol, depth + 1)) {
      return true;
    }
  }

  return false;
}

function extractScheduleLitLookup(
  sheet: ExcelJS.Worksheet,
): Map<string, Record<Site, boolean>> {
  const map = new Map<string, Record<Site, boolean>>();
  for (let r = 1; r <= sheet.rowCount; r += 1) {
    const row = sheet.getRow(r);
    let baratCol = 0;
    let utaraCol = 0;
    for (let c = 1; c <= sheet.columnCount; c += 1) {
      const label = norm(cellText(row.getCell(c).value));
      if (!baratCol && label === 'lit barat') baratCol = c;
      if (!utaraCol && label === 'lit utara') utaraCol = c;
    }
    if (!baratCol || !utaraCol) continue;

    const dateCol = Math.min(baratCol, utaraCol) - 1;
    if (dateCol < 1) continue;

    for (let dataRow = r + 1; dataRow <= sheet.rowCount; dataRow += 1) {
      const date = resolveWorksheetCellDate(sheet, dataRow, dateCol);
      if (!date) {
        const baratRaw = norm(
          cellText(sheet.getRow(dataRow).getCell(baratCol).value),
        );
        const utaraRaw = norm(
          cellText(sheet.getRow(dataRow).getCell(utaraCol).value),
        );
        if (!baratRaw && !utaraRaw) break;
        continue;
      }
      const dRow = sheet.getRow(dataRow);
      const baratYes = norm(cellText(dRow.getCell(baratCol).value)) === 'yes';
      const utaraYes = norm(cellText(dRow.getCell(utaraCol).value)) === 'yes';
      const prev = map.get(date);
      map.set(date, {
        BARAT: Boolean(prev?.BARAT) || baratYes,
        UTARA: Boolean(prev?.UTARA) || utaraYes,
      });
    }
  }
  return map;
}

export type ScheduleCsvBlockMeta = {
  date: string;
  lit: Record<Site, boolean>;
};

export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(field);
      field = '';
    } else if (ch === '\r') {
      if (csvText[i + 1] === '\n') i += 1;
      currentRow.push(field);
      rows.push(currentRow);
      currentRow = [];
      field = '';
    } else if (ch === '\n') {
      currentRow.push(field);
      rows.push(currentRow);
      currentRow = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || currentRow.length > 0) {
    currentRow.push(field);
    rows.push(currentRow);
  }
  return rows;
}

export function parseScheduleCsvBlocks(csvText: string): ScheduleCsvBlockMeta[] {
  const rows = parseCsvRows(csvText);
  const blocks: ScheduleCsvBlockMeta[] = [];
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const nextRow = rows[i + 1];
    if (
      norm(nextRow?.[2] ?? '') === 'pic' &&
      norm(nextRow?.[5] ?? '') === 'pic'
    ) {
      const headerRow = rows[i];
      const baratRaw = headerRow?.[2] ?? '';
      const utaraRaw = headerRow?.[5] ?? '';
      const candidate =
        parseFlexibleDate(baratRaw) ??
        parseFlexibleDate(utaraRaw) ??
        parseFlexibleDate(headerRow?.[0] ?? '') ??
        parseFlexibleDate(nextRow?.[0] ?? '');
      blocks.push({
        date: candidate ?? '',
        lit: {
          BARAT: hasLitMarker(baratRaw),
          UTARA: hasLitMarker(utaraRaw),
        },
      });
    }
  }
  return blocks;
}

export function parseScheduleCsvDates(csvText: string): string[] {
  return parseScheduleCsvBlocks(csvText).map((block) => block.date);
}

function isOne(value: ExcelJS.CellValue): boolean {
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') return value.trim() === '1';
  if (value && typeof value === 'object' && 'result' in value) {
    return isOne(value.result as ExcelJS.CellValue);
  }
  return false;
}

function parseLocation(value: string): Location {
  const text = value.trim().toLowerCase();
  if (text === 'barat') return 'BARAT';
  if (text === 'utara') return 'UTARA';
  return 'BOTH';
}

function splitSlotNicknames(
  raw: string,
  knownNicknames: Set<string>,
): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (knownNicknames.has(norm(trimmed))) return [trimmed];
  if (trimmed.includes(',')) {
    return trimmed
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
  }
  return [trimmed];
}

export function parseSpreadsheetWorkbook(
  workbook: ExcelJS.Workbook,
  scheduleCsvText?: string,
): ParsedSpreadsheetData {
  const list = workbook.getWorksheet('List');
  const schedule = workbook.getWorksheet('Schedule');
  const duties = workbook.getWorksheet('Jumlah Tugas');
  const equipment = workbook.getWorksheet('Equipment');

  if (!list || !schedule || !duties || !equipment) {
    throw new BadGatewayException(
      'Sheet List, Schedule, Jumlah Tugas, atau Equipment tidak ditemukan pada Google Spreadsheet',
    );
  }

  const members: SheetMember[] = [];
  const seenNicknames = new Set<string>();

  list.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const nickname = cellText(row.getCell(3).value);
    if (!nickname || seenNicknames.has(norm(nickname))) return;
    const posisi = cellText(row.getCell(7).value);
    const parts = posisi
      .split(',')
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean);
    seenNicknames.add(norm(nickname));
    members.push({
      fullName: cellText(row.getCell(2).value) || nickname,
      nickname,
      location: parseLocation(cellText(row.getCell(5).value)),
      canCamper: parts.includes('camper'),
      canSwitcher: parts.includes('switcher'),
      isPic: cellText(row.getCell(8).value).toLowerCase() === 'yes',
    });
  });

  const csvBlocks = scheduleCsvText
    ? parseScheduleCsvBlocks(scheduleCsvText)
    : [];
  const litLookup = extractScheduleLitLookup(schedule);
  const startRows: number[] = [];
  for (let r = 2; r <= schedule.rowCount; r += 1) {
    const row = schedule.getRow(r);
    if (
      norm(cellText(row.getCell(3).value)) === 'pic' &&
      norm(cellText(row.getCell(6).value)) === 'pic'
    ) {
      startRows.push(r - 1);
    }
  }

  const blockMap = new Map<string, SheetScheduleBlock>();
  const extraDuties: SheetDuty[] = [];

  startRows.forEach((start, index) => {
    const date =
      resolveWorksheetCellDate(schedule, start, 3) ??
      resolveWorksheetCellDate(schedule, start, 6) ??
      resolveWorksheetCellDate(schedule, start, 1) ??
      resolveWorksheetCellDate(schedule, start + 1, 1) ??
      (csvBlocks[index]?.date || null);

    if (!date) return;

    const lookupLit = litLookup.get(date);
    const csvLit = csvBlocks[index]?.lit;
    const lit: Record<Site, boolean> = {
      BARAT:
        resolveWorksheetCellLit(schedule, start, 3) ||
        resolveWorksheetCellLit(schedule, start, 4) ||
        Boolean(csvLit?.BARAT) ||
        Boolean(lookupLit?.BARAT),
      UTARA:
        resolveWorksheetCellLit(schedule, start, 6) ||
        resolveWorksheetCellLit(schedule, start, 7) ||
        Boolean(csvLit?.UTARA) ||
        Boolean(lookupLit?.UTARA),
    };

    const slots: SheetSlot[] = [];
    for (const roleRow of ROLE_ROWS) {
      const row = schedule.getRow(start + roleRow.offset);
      const sideEntries: { site: Site; role: Role; raw: string }[] = [
        {
          site: 'BARAT',
          role: roleRow.barat,
          raw: cellText(row.getCell(4).value),
        },
        {
          site: 'UTARA',
          role: roleRow.utara,
          raw: cellText(row.getCell(7).value),
        },
      ];

      for (const entry of sideEntries) {
        const names = splitSlotNicknames(entry.raw, seenNicknames);
        if (names.length === 0) continue;

        names.forEach((nickname, idx) => {
          const key = norm(nickname);
          if (!seenNicknames.has(key)) {
            seenNicknames.add(key);
            members.push({
              fullName: nickname,
              nickname,
              location: entry.site,
              canCamper: entry.role !== 'PIC' && entry.role !== 'SWITCHER',
              canSwitcher: entry.role === 'SWITCHER',
              isPic: entry.role === 'PIC',
            });
          }
          if (idx === 0 || idx === 1) {
            slots.push({
              date,
              site: entry.site,
              role: entry.role,
              position: (idx + 1) as 1 | 2,
              nickname,
            });
          } else {
            extraDuties.push({ date, nickname });
          }
        });
      }
    }

    const links: Record<Site, string> = { BARAT: '', UTARA: '' };
    const linkRow = schedule.getRow(start + 6);
    if (norm(cellText(linkRow.getCell(3).value)) === 'link spotify') {
      links.BARAT = cellText(linkRow.getCell(4).value);
    }
    if (norm(cellText(linkRow.getCell(6).value)) === 'link spotify') {
      links.UTARA = cellText(linkRow.getCell(7).value);
    }

    const existing = blockMap.get(date);
    if (existing) {
      existing.slots.push(...slots);
      existing.lit.BARAT = existing.lit.BARAT || lit.BARAT;
      existing.lit.UTARA = existing.lit.UTARA || lit.UTARA;
      if (links.BARAT) existing.links.BARAT = links.BARAT;
      if (links.UTARA) existing.links.UTARA = links.UTARA;
    } else {
      blockMap.set(date, { date, lit, slots, links });
    }
  });

  const dutyDates: { col: number; date: string }[] = [];
  for (let col = 3; col <= duties.columnCount; col += 1) {
    const date = resolveWorksheetCellDate(duties, 1, col);
    if (date) dutyDates.push({ col, date });
  }

  const dutyRows: SheetDuty[] = [];
  duties.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const nickname = cellText(row.getCell(1).value);
    if (!nickname) return;
    const key = norm(nickname);
    if (!seenNicknames.has(key)) {
      seenNicknames.add(key);
      members.push({
        fullName: nickname,
        nickname,
        location: 'BOTH',
        canCamper: true,
        canSwitcher: false,
        isPic: false,
      });
    }
    for (const column of dutyDates) {
      if (isOne(row.getCell(column.col).value)) {
        dutyRows.push({ nickname, date: column.date });
      }
    }
  });

  const gear: SheetGear[] = [];
  const gearCount = new Map<string, number>();
  equipment.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const description = cellText(row.getCell(2).value);
    if (!description) return;
    const serialNumber = cellText(row.getCell(3).value);
    const next = (gearCount.get(description) ?? 0) + 1;
    gearCount.set(description, next);
    gear.push({
      name: next === 1 ? description : `${description} #${next}`,
      description,
      serialNumber,
    });
  });

  return {
    members,
    scheduleBlocks: Array.from(blockMap.values()),
    duties: dutyRows,
    extraDuties,
    gear,
  };
}

export async function fetchSpreadsheetData(
  spreadsheetInput = process.env.GOOGLE_SPREADSHEET_ID ?? DEFAULT_SPREADSHEET_ID,
): Promise<ParsedSpreadsheetData> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetInput);
  const xlsxUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/export?format=xlsx`;
  const csvUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/gviz/tq?tqx=out:csv&sheet=Schedule`;

  let xlsxResponse: Response;
  let scheduleCsvText: string | undefined;

  try {
    const [xlsxRes, csvRes] = await Promise.all([
      fetch(xlsxUrl, { signal: AbortSignal.timeout(25000) }),
      fetch(csvUrl, { signal: AbortSignal.timeout(15000) }).catch(() => null),
    ]);
    xlsxResponse = xlsxRes;
    if (csvRes?.ok) {
      scheduleCsvText = await csvRes.text();
    }
  } catch (error) {
    throw new BadGatewayException(
      `Gagal menghubungi Google Spreadsheet: ${error instanceof Error ? error.message : 'jaringan bermasalah'}`,
    );
  }

  if (!xlsxResponse.ok) {
    throw new BadGatewayException(
      `Google Spreadsheet mengembalikan status ${xlsxResponse.status}. Pastikan akses spreadsheet publik/dapat dilihat.`,
    );
  }

  const workbook = new ExcelJS.Workbook();
  try {
    const arrayBuffer = await xlsxResponse.arrayBuffer();
    await workbook.xlsx.load(arrayBuffer);
  } catch (error) {
    throw new BadGatewayException(
      `Gagal membaca file Google Spreadsheet: ${error instanceof Error ? error.message : 'format tidak dikenali'}`,
    );
  }

  return parseSpreadsheetWorkbook(workbook, scheduleCsvText);
}
