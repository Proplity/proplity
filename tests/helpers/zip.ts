// The smallest zip file whose table of contents claims `claimed` unpacked bytes for each of its
// `parts` parts. Only the table is ever read by the spreadsheet guard (lib/xlsx.ts), so the parts'
// own bytes can be missing: this is a stand-in for a "zip bomb" without making a real one.
export function zipClaiming(claimed: number, parts = 1): Buffer {
  const name = Buffer.from('xl/worksheets/sheet1.xml');
  const entries: Buffer[] = [];
  for (let i = 0; i < parts; i++) {
    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt32LE(claimed, 24);
    header.writeUInt16LE(name.length, 28);
    entries.push(Buffer.concat([new Uint8Array(header), new Uint8Array(name)]));
  }
  const directory = Buffer.concat(entries.map((e) => new Uint8Array(e)));
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(parts, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(0, 16);
  return Buffer.concat([new Uint8Array(directory), new Uint8Array(end)]);
}
