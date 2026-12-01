import 'dotenv/config';
import { PrismaClient, Location, Role, Site } from '@prisma/client';
import ExcelJS from 'exceljs';
import { join } from 'path';

const prisma = new PrismaClient();

type MemberSeed = {
  fullName: string;
  nickname: string;
  location: Location;
  canCamper: boolean;
  canSwitcher: boolean;
  isPic: boolean;
};

type SlotSeed = {
  date: string;
  site: Site;
  role: Role;
  position: 1 | 2;
  nickname: string;
};

const ROLE_ROWS: { offset: number; barat: Role; utara: Role }[] = [
  { offset: 1, barat: 'PIC', utara: 'PIC' },
  { offset: 2, barat: 'MOVING_CAM', utara: 'MOVING_CAM' },
  { offset: 3, barat: 'RIGHT_CAM', utara: 'WIDE_CAM' },
  { offset: 4, barat: 'CENTRE_CAM', utara: 'CENTRE_CAM' },
  { offset: 5, barat: 'SWITCHER', utara: 'SWITCHER' },
];

function norm(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function cellText(value: ExcelJS.CellValue): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Date) return '';
  if (typeof value === 'object' && 'richText' in value) {
    return value.richText.map((part) => part.text).join('').trim();
  }
  if (typeof value === 'object' && 'text' in value && typeof value.text === 'string') {
    return value.text.trim();
  }
  if (typeof value === 'object' && 'result' in value) {
    return cellText(value.result);
  }
  return '';
}

function cellDate(value: ExcelJS.CellValue): string | null {
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = value.getMonth() + 1;
    const day = value.getDate();
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  if (value && typeof value === 'object' && 'result' in value) {
    return cellDate(value.result);
  }
  return null;
}

function isOne(value: ExcelJS.CellValue): boolean {
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') return value.trim() === '1';
  if (value && typeof value === 'object' && 'result' in value) {
    return isOne(value.result);
  }
  return false;
}

function parseLocation(value: string): Location {
  const text = value.trim().toLowerCase();
  if (text === 'barat') return 'BARAT';
  if (text === 'utara') return 'UTARA';
  return 'BOTH';
}

async function main() {
  const workbook = new ExcelJS.Workbook();
  const filePath = join(__dirname, '..', '..', 'data', 'LOJF CamPer.xlsx');
  await workbook.xlsx.readFile(filePath);

  const list = workbook.getWorksheet('List');
  const schedule = workbook.getWorksheet('Schedule');
  const duties = workbook.getWorksheet('Jumlah Tugas');
  const equipment = workbook.getWorksheet('Equipment');
  if (!list || !schedule || !duties || !equipment) {
    throw new Error('Sheet List, Schedule, Jumlah Tugas, atau Equipment tidak ditemukan');
  }

  const members: MemberSeed[] = [];
  const seen = new Set<string>();
  list.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const nickname = cellText(row.getCell(3).value);
    if (!nickname || seen.has(norm(nickname))) return;
    const posisi = cellText(row.getCell(7).value);
    const parts = posisi
      .split(',')
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean);
    seen.add(norm(nickname));
    members.push({
      fullName: cellText(row.getCell(2).value) || nickname,
      nickname,
      location: parseLocation(cellText(row.getCell(5).value)),
      canCamper: parts.includes('camper'),
      canSwitcher: parts.includes('switcher'),
      isPic: cellText(row.getCell(8).value).toLowerCase() === 'yes',
    });
  });

  const slots: SlotSeed[] = [];
  const scheduleDates: string[] = [];
  for (const start of [3, 11, 19, 27, 35]) {
    const date = cellDate(schedule.getRow(start).getCell(3).value);
    if (!date) continue;
    scheduleDates.push(date);
    for (const roleRow of ROLE_ROWS) {
      const row = schedule.getRow(start + roleRow.offset);
      const baratRaw = cellText(row.getCell(4).value);
      const utaraRaw = cellText(row.getCell(7).value);
      const splitCell = (raw: string) => {
        if (!raw) return [];
        if (seen.has(norm(raw))) return [raw];
        return raw
          .split(',')
          .map((part) => part.trim())
          .filter(Boolean)
          .slice(0, 2);
      };
      splitCell(baratRaw).forEach((name, idx) => {
        slots.push({
          date,
          site: 'BARAT',
          role: roleRow.barat,
          position: (idx + 1) as 1 | 2,
          nickname: name,
        });
      });
      splitCell(utaraRaw).forEach((name, idx) => {
        slots.push({
          date,
          site: 'UTARA',
          role: roleRow.utara,
          position: (idx + 1) as 1 | 2,
          nickname: name,
        });
      });
    }
  }

  for (const slot of slots) {
    const key = norm(slot.nickname);
    if (seen.has(key)) continue;
    seen.add(key);
    members.push({
      fullName: slot.nickname,
      nickname: slot.nickname,
      location: slot.site,
      canCamper: slot.role !== 'PIC' && slot.role !== 'SWITCHER',
      canSwitcher: slot.role === 'SWITCHER',
      isPic: slot.role === 'PIC',
    });
    console.warn(`Anggota dari jadwal ditambahkan karena tidak ada di List: ${slot.nickname}`);
  }

  const dutyRows: { nickname: string; date: string }[] = [];
  const dutyDates: { col: number; date: string }[] = [];
  const header = duties.getRow(1);
  for (let col = 3; col <= duties.columnCount; col += 1) {
    const date = cellDate(header.getCell(col).value);
    if (date) dutyDates.push({ col, date });
  }
  duties.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const nickname = cellText(row.getCell(1).value);
    if (!nickname) return;
    for (const column of dutyDates) {
      if (isOne(row.getCell(column.col).value)) {
        dutyRows.push({ nickname, date: column.date });
      }
    }
  });

  const gear: { name: string; description: string }[] = [];
  const gearCount = new Map<string, number>();
  equipment.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const description = cellText(row.getCell(2).value);
    if (!description) return;
    const next = (gearCount.get(description) ?? 0) + 1;
    gearCount.set(description, next);
    gear.push({
      name: next === 1 ? description : `${description} #${next}`,
      description,
    });
  });

  await prisma.assignment.deleteMany();
  await prisma.historicalDuty.deleteMany();
  await prisma.serviceLink.deleteMany();
  await prisma.service.deleteMany();
  await prisma.member.deleteMany();
  await prisma.gear.deleteMany();

  await prisma.member.createMany({ data: members });
  const stored = await prisma.member.findMany();
  const idByNick = new Map(stored.map((member) => [norm(member.nickname), member.id]));

  const served = new Set<string>();
  for (const date of scheduleDates) {
    const service = await prisma.service.create({
      data: { date, onSchedule: true },
    });
    const daySlots = slots.filter((slot) => slot.date === date);
    for (const slot of daySlots) {
      const memberId = idByNick.get(norm(slot.nickname));
      if (!memberId) {
        console.warn(`Slot dilewati, anggota tidak ketemu: ${slot.nickname}`);
        continue;
      }
      await prisma.assignment.create({
        data: {
          serviceId: service.id,
          memberId,
          site: slot.site,
          role: slot.role,
          position: slot.position,
        },
      });
      served.add(`${memberId}|${date}`);
    }
  }

  let historical = 0;
  for (const duty of dutyRows) {
    const memberId = idByNick.get(norm(duty.nickname));
    if (!memberId || served.has(`${memberId}|${duty.date}`)) continue;
    const service = await prisma.service.upsert({
      where: { date: duty.date },
      create: { date: duty.date, onSchedule: false },
      update: {},
    });
    await prisma.historicalDuty.create({
      data: { serviceId: service.id, memberId },
    });
    served.add(`${memberId}|${duty.date}`);
    historical += 1;
  }

  await prisma.gear.createMany({
    data: gear.map((item) => ({
      name: item.name,
      description: item.description,
      serialNumber: '',
    })),
  });

  console.log(
    `Seed selesai: ${members.length} anggota, ${scheduleDates.length} tanggal jadwal, ${slots.length} slot, ${historical} catatan historis, ${gear.length} gear.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
