import ExcelJS from 'exceljs';
import {
  DEFAULT_SPREADSHEET_ID,
  extractSpreadsheetId,
  parseFlexibleDate,
  parseScheduleCsvBlocks,
  parseScheduleCsvDates,
  parseSpreadsheetWorkbook,
} from './google-sheets';

describe('google-sheets parser', () => {
  it('extracts spreadsheet ID from full URLs or raw IDs', () => {
    expect(
      extractSpreadsheetId(
        'https://docs.google.com/spreadsheets/d/163eEY1WRIvcwsvr7DDpuqdsqlmQDAnqkM7d3Gvu_x24/edit?pli=1&gid=0#gid=0',
      ),
    ).toBe('163eEY1WRIvcwsvr7DDpuqdsqlmQDAnqkM7d3Gvu_x24');
    expect(extractSpreadsheetId('')).toBe(DEFAULT_SPREADSHEET_ID);
    expect(extractSpreadsheetId('custom_id-123')).toBe('custom_id-123');
  });

  it('parses flexible English and Indonesian dates including (LIT) suffixes', () => {
    expect(parseFlexibleDate('5 December 2026 (LIT)')).toBe('2026-12-05');
    expect(parseFlexibleDate('19 Desember 2026 (LIT)')).toBe('2026-12-19');
    expect(parseFlexibleDate('2 January 27')).toBe('2027-01-02');
    expect(parseFlexibleDate('17 Jan 2026')).toBe('2026-01-17');
    expect(parseFlexibleDate('2026-12-12')).toBe('2026-12-12');
    expect(parseFlexibleDate('#VALUE!')).toBeNull();
  });

  it('extracts schedule block dates and LIT flags from GVIZ Schedule CSV', () => {
    const csv = [
      '"","","5 December 2026 (LIT)","","","5 December 2026"',
      '"","","PIC","Ken","","PIC","Alfons"',
      '"","","19 December 2026 (LIT)","","","19 December 2026 (LIT)"',
      '"","","PIC","Darren","","PIC",""',
    ].join('\n');
    expect(parseScheduleCsvDates(csv)).toEqual(['2026-12-05', '2026-12-19']);
    expect(parseScheduleCsvBlocks(csv)).toEqual([
      { date: '2026-12-05', lit: { BARAT: true, UTARA: false } },
      { date: '2026-12-19', lit: { BARAT: true, UTARA: true } },
    ]);
  });

  it('parses List and Schedule (with formula refs & comma co-assignees) and ignores other sheets', () => {
    const wb = new ExcelJS.Workbook();

    const list = wb.addWorksheet('List');
    list.addRow([null, 'Nama', 'Nama Panggilan', 'Telp', 'Feast Loc.', 'Bday', 'Posisi', 'PIC']);
    list.addRow([1, 'Kenneth Willim', 'Ken', '', 'Both', '', 'Camper, Switcher', 'Yes']);
    list.addRow([2, 'Alfonsus Natanael', 'Alfons', '', 'Both', '', 'Camper, Switcher', 'Yes']);
    list.addRow([3, 'Claudius Shendy', 'Shendy', '', 'Utara', '', 'Camper, Switcher', '']);
    list.addRow([4, 'Abraham Paskal', 'Paskal / Abe', '', 'Both', '', 'Camper, Switcher', 'Yes']);

    const sched = wb.addWorksheet('Schedule');
    sched.getRow(3).getCell(3).value = { formula: 'N12' } as ExcelJS.CellValue;
    sched.getRow(4).getCell(3).value = 'PIC';
    sched.getRow(4).getCell(4).value = 'Ken';
    sched.getRow(4).getCell(6).value = 'PIC';
    sched.getRow(4).getCell(7).value = 'Paskal / Abe';
    sched.getRow(5).getCell(3).value = 'Moving Cam';
    sched.getRow(5).getCell(6).value = 'Moving Cam';
    sched.getRow(6).getCell(3).value = 'Right Cam';
    sched.getRow(6).getCell(6).value = 'Wide Cam';
    sched.getRow(7).getCell(3).value = 'Centre Cam';
    sched.getRow(7).getCell(6).value = 'Centre Cam';
    sched.getRow(8).getCell(3).value = 'Switcher';
    sched.getRow(8).getCell(6).value = 'Switcher';
    sched.getRow(8).getCell(7).value = 'Alfons, Shendy';
    sched.getRow(9).getCell(3).value = 'Link Spotify';
    sched.getRow(9).getCell(4).value = 'https://open.spotify.com/playlist/test';
    sched.getRow(12).getCell(11).value = new Date('2026-12-05T00:00:00.000Z');
    sched.getRow(12).getCell(12).value = 'YES';
    sched.getRow(12).getCell(13).value = 'NO';
    sched.getRow(12).getCell(14).value = {
      formula: 'TEXT(K12, "d mmmm yyyy") & IF(L12="YES", " (LIT)", "")',
    } as ExcelJS.CellValue;

    const duties = wb.addWorksheet('Jumlah Tugas');
    duties.addRow(['Nama Panggilan', 'Total', new Date('2026-01-17T00:00:00.000Z')]);
    duties.addRow(['Ken', 1, 1]);

    const equip = wb.addWorksheet('Equipment');
    equip.addRow(['', 'Description', 'Serial Number']);
    equip.addRow(['', 'Sony FX30', 'SN-01']);
    equip.addRow(['', 'Sony FX30', '']);

    const parsed = parseSpreadsheetWorkbook(wb);

    expect(parsed.members).toHaveLength(4);
    expect(parsed.scheduleBlocks).toHaveLength(1);
    expect(parsed.scheduleBlocks[0].date).toBe('2026-12-05');
    expect(parsed.scheduleBlocks[0].lit).toEqual({
      BARAT: true,
      UTARA: false,
    });
    expect(parsed.scheduleBlocks[0].slots).toEqual([
      {
        date: '2026-12-05',
        site: 'BARAT',
        role: 'PIC',
        position: 1,
        nickname: 'Ken',
      },
      {
        date: '2026-12-05',
        site: 'UTARA',
        role: 'PIC',
        position: 1,
        nickname: 'Paskal / Abe',
      },
      {
        date: '2026-12-05',
        site: 'UTARA',
        role: 'SWITCHER',
        position: 1,
        nickname: 'Alfons',
      },
      {
        date: '2026-12-05',
        site: 'UTARA',
        role: 'SWITCHER',
        position: 2,
        nickname: 'Shendy',
      },
    ]);
    expect(parsed.extraDuties).toEqual([]);
    expect(parsed.scheduleBlocks[0].links.BARAT).toBe(
      'https://open.spotify.com/playlist/test',
    );
    expect(parsed.duties).toEqual([]);
    expect(parsed.gear).toEqual([]);
  });

  it('parses a workbook that only contains List and Schedule', () => {
    const wb = new ExcelJS.Workbook();
    const list = wb.addWorksheet('List');
    list.addRow([null, 'Nama', 'Nama Panggilan', 'Telp', 'Feast Loc.', 'Bday', 'Posisi', 'PIC']);
    list.addRow([1, 'Kenneth Willim', 'Ken', '', 'Both', '', 'Camper, Switcher', 'Yes']);

    const sched = wb.addWorksheet('Schedule');
    sched.getRow(3).getCell(3).value = new Date('2026-12-05T00:00:00.000Z');
    sched.getRow(4).getCell(3).value = 'PIC';
    sched.getRow(4).getCell(4).value = 'Ken';
    sched.getRow(4).getCell(6).value = 'PIC';
    sched.getRow(5).getCell(3).value = 'Moving Cam';
    sched.getRow(5).getCell(6).value = 'Moving Cam';
    sched.getRow(6).getCell(3).value = 'Right Cam';
    sched.getRow(6).getCell(6).value = 'Wide Cam';
    sched.getRow(7).getCell(3).value = 'Centre Cam';
    sched.getRow(7).getCell(6).value = 'Centre Cam';
    sched.getRow(8).getCell(3).value = 'Switcher';
    sched.getRow(8).getCell(6).value = 'Switcher';

    const parsed = parseSpreadsheetWorkbook(wb);
    expect(parsed.members.map((member) => member.nickname)).toEqual(['Ken']);
    expect(parsed.scheduleBlocks).toHaveLength(1);
    expect(parsed.duties).toEqual([]);
    expect(parsed.gear).toEqual([]);
  });
});
