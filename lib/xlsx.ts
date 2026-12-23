import ExcelJS from 'exceljs';
import { neutraliseFormula } from '@/lib/csv';

export async function toXlsx(
  rows: Record<string, unknown>[],
  columns: string[],
  sheetName: string,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);
  sheet.columns = columns.map((c) => ({ header: c, key: c, width: 18 }));
  sheet.addRows(
    rows.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [k, typeof v === 'string' ? neutraliseFormula(v) : v]),
      ),
    ),
  );
  sheet.getRow(1).font = { bold: true };
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

/** A spreadsheet that cannot be read, or is far bigger once opened than a real one would be. */
export class SpreadsheetError extends Error {}

// An .xlsx file is a zip. The upload limit counts the zipped bytes, so a file of a few hundred
// kilobytes can unpack to gigabytes (a "zip bomb") and exhaust the server's memory while it is
// read. A real portfolio sheet (500 rows) unpacks to well under a megabyte. The table of contents
// at the end of the zip says what every part unpacks to, so it is read first and anything
// oversized is refused before a single byte is decompressed. (The reader itself checks that each
// part really unpacks to what the table says.)
const MAX_UNPACKED_BYTES = 5_000_000;
const MAX_PARTS = 200;

export function assertSaneSpreadsheet(buffer: Buffer): void {
  const bad = () => new SpreadsheetError('That file could not be read as an .xlsx spreadsheet');
  const tooBig = () => new SpreadsheetError('That spreadsheet is too large when opened');

  // End-of-central-directory record: signature 0x06054b50, within the last 64 KB + 22 bytes.
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 22 - 0xffff); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw bad();
  const parts = buffer.readUInt16LE(eocd + 10);
  const directorySize = buffer.readUInt32LE(eocd + 12);
  const directoryStart = buffer.readUInt32LE(eocd + 16);
  // 0xffff / 0xffffffff mean "see the zip64 record": far beyond anything a sheet of this size needs.
  if (parts === 0xffff || directorySize === 0xffffffff || directoryStart === 0xffffffff) {
    throw tooBig();
  }
  if (parts > MAX_PARTS) throw tooBig();
  if (directoryStart + directorySize > buffer.length) throw bad();

  let offset = directoryStart;
  let unpacked = 0;
  for (let n = 0; n < parts; n++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) throw bad();
    const size = buffer.readUInt32LE(offset + 24);
    if (size === 0xffffffff) throw tooBig();
    unpacked += size;
    if (unpacked > MAX_UNPACKED_BYTES) throw tooBig();
    offset +=
      46 +
      buffer.readUInt16LE(offset + 28) +
      buffer.readUInt16LE(offset + 30) +
      buffer.readUInt16LE(offset + 32);
  }
}

// Reads the first worksheet's first row as headers, every subsequent row as
// a record keyed by those headers -- mirrors parseCsv's output shape so
// import routes can share the same row-validation code for either format.
export async function parseXlsx(buffer: Buffer): Promise<Record<string, string>[]> {
  assertSaneSpreadsheet(buffer);
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new SpreadsheetError('That file could not be read as an .xlsx spreadsheet');
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    headers[colNumber] = String(cell.value ?? '');
  });

  const rows: Record<string, string>[] = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const record: Record<string, string> = {};
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const header = headers[colNumber];
      if (!header) return;
      // A date cell would otherwise become "Mon Sep 01 2025 ...", which no import can read.
      const value = cell.value;
      record[header] =
        value == null
          ? ''
          : value instanceof Date
            ? value.toISOString().slice(0, 10)
            : typeof value === 'object'
              ? cell.text
              : String(value);
    });
    if (Object.keys(record).length > 0) rows.push(record);
  });
  return rows;
}
