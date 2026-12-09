import { memberStatuses, normalizeMemberStatus } from './MemberStatus.js';

const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeRelationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRelationships = 'http://schemas.openxmlformats.org/package/2006/relationships';
const workbookMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const encoder = new TextEncoder();

function xmlText(value) {
  return String(value ?? '').replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function worksheet(members) {
  const rows = [['Name', 'Email', 'Phone', 'Notes', 'Status'], ...members.map(member => [
    member.name, member.email, member.phone, member.notes,
    normalizeMemberStatus(member.memberStatus) ?? member.memberStatus
  ])];
  const data = rows.map((row, index) => `<row r="${index + 1}">${row.map((value, column) =>
    `<c r="${'ABCDE'[column]}${index + 1}" t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`
  ).join('')}</row>`).join('');
  return `<worksheet xmlns="${spreadsheet}"><cols><col min="1" max="1" width="30" customWidth="1"/><col min="2" max="2" width="36" customWidth="1"/><col min="3" max="3" width="23" customWidth="1"/><col min="4" max="4" width="45" customWidth="1"/><col min="5" max="5" width="16" customWidth="1"/></cols><sheetData>${data}</sheetData><autoFilter ref="A1:E${rows.length}"/></worksheet>`;
}

export function createMemberWorkbook(members, status = '') {
  const names = memberStatuses.includes(status) ? [status] : ['All members', ...memberStatuses];
  const sheets = names.map((name, i) => ({ name, id: i + 1 }));
  const files = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
      ${sheets.map(({id}) => `<Override PartName="/xl/worksheets/sheet${id}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}
      </Types>`,
    '_rels/.rels': `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${officeRelationships}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${spreadsheet}" xmlns:r="${officeRelationships}"><sheets>${sheets.map(({name,id}) =>
      `<sheet name="${name}" sheetId="${id}" r:id="rId${id}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageRelationships}">${sheets.map(({id}) =>
      `<Relationship Id="rId${id}" Type="${officeRelationships}/worksheet" Target="worksheets/sheet${id}.xml"/>`).join('')}</Relationships>`
  };
  for (const {name, id} of sheets) {
    const rows = name === 'All members' ? members : members.filter(member => normalizeMemberStatus(member.memberStatus) === name);
    files[`xl/worksheets/sheet${id}.xml`] = worksheet(rows);
  }
  return new Blob(zipParts(files), { type: workbookMime });
}

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  return crc;
});

// XLSX files are ZIP archives. Store XML parts uncompressed to avoid an external dependency.
function zipParts(files) {
  const parts = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  for (const [path, content] of Object.entries(files)) {
    const name = encoder.encode(path);
    const bytes = encoder.encode(content);
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    crc ^= 0xffffffff;

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);
    parts.push(local.buffer, name, bytes);

    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer, 6, 26).set(new Uint8Array(local.buffer, 4, 26));
    central.setUint32(42, offset, true);
    directory.push(central.buffer, name);
    offset += 30 + name.length + bytes.length;
    directorySize += 46 + name.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, directory.length / 2, true);
  end.setUint16(10, directory.length / 2, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return [...parts, ...directory, end.buffer];
}
