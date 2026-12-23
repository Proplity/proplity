import { describe, expect, it } from 'vitest';
import { zipClaiming } from '../helpers/zip';
import { SpreadsheetError, assertSaneSpreadsheet, parseXlsx, toXlsx } from '@/lib/xlsx';

describe('spreadsheet import: zip bomb guard', () => {
  it('accepts a real workbook and reads it', async () => {
    const buffer = await toXlsx([{ name: 'Sunrise Court', city: 'Lagos' }], ['name', 'city'], 'S');
    expect(() => assertSaneSpreadsheet(buffer)).not.toThrow();
    await expect(parseXlsx(buffer)).resolves.toEqual([{ name: 'Sunrise Court', city: 'Lagos' }]);
  });

  it('refuses a file that unpacks to far more than a sheet of 500 rows needs', () => {
    expect(() => assertSaneSpreadsheet(zipClaiming(2_000_000_000))).toThrow(SpreadsheetError);
    expect(() => assertSaneSpreadsheet(zipClaiming(3_000_000, 2))).toThrow(SpreadsheetError);
    expect(() => assertSaneSpreadsheet(zipClaiming(100_000))).not.toThrow();
  });

  it('refuses a zip with a huge number of parts, a zip64 marker or no table of contents', () => {
    expect(() => assertSaneSpreadsheet(zipClaiming(10, 201))).toThrow(SpreadsheetError);
    expect(() => assertSaneSpreadsheet(zipClaiming(0xffffffff))).toThrow(SpreadsheetError);
    expect(() => assertSaneSpreadsheet(Buffer.from('not a spreadsheet at all'))).toThrow(
      SpreadsheetError,
    );
    expect(() => assertSaneSpreadsheet(Buffer.alloc(0))).toThrow(SpreadsheetError);
  });

  it('reports a corrupt .xlsx as a spreadsheet error, not a crash', async () => {
    const real = await toXlsx([{ a: 'x' }], ['a'], 'S');
    const damaged = Buffer.from(real);
    damaged.fill(0, damaged.length - 200);
    await expect(parseXlsx(damaged)).rejects.toBeInstanceOf(SpreadsheetError);
  });
});
