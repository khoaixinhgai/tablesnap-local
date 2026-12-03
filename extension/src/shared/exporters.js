/**
 * TableSnap Local — Pure Client-Side OOXML Excel (.xlsx) & Tabular Exporters
 *
 * Generates real Microsoft Excel .xlsx files (valid ZIP archive with OOXML
 * workbook/worksheet/styles XML) with ZERO external dependencies and ZERO backend!
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Builds an uncompressed (STORE method) standard ZIP archive from UTF-8 text files.
 * 100% compatible with Excel, Google Sheets, Apple Numbers, LibreOffice, and unzip.
 * @param {Array<{ name: string, content: string }>} files
 * @returns {Uint8Array}
 */
export function buildZipStore(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const checksum = crc32(dataBytes);

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Compression: STORE (0)
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0x5421, true); // Mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central dir signature
    cv.setUint16(4, 20, true); // Version made by
    cv.setUint16(6, 20, true); // Version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // STORE
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // End of central dir signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    out.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    out.set(part, pos);
    pos += part.length;
  }
  out.set(eocd, pos);
  return out;
}

function escapeXml(val) {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

function colIndexToLetter(index) {
  let n = index;
  let letters = '';
  while (n >= 0) {
    letters = String.fromCharCode((n % 26) + 65) + letters;
    n = Math.floor(n / 26) - 1;
  }
  return letters;
}

/**
 * Cleans numeric currency strings like "$1,250.50" or "250.000đ" into plain numeric strings.
 */
export function cleanNumericValue(raw) {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  // Match standard US currency/number: $1,234.56 or -1,234.56%
  if (/^[-+]?[$€£¥₫]?\s*\d{1,3}(,\d{3})+(\.\d+)?\s*%?$/.test(str)) {
    return str.replace(/[$€£¥₫,%\s]/g, '');
  }
  // Match VN/EU thousands format: 250.000đ or 1.250.000 VND
  if (/^[-+]?\d{1,3}(\.\d{3})+\s*(đ|vnd|vnđ)?$/i.test(str)) {
    return str.replace(/[.\s]|vnd|vnđ|đ/gi, '');
  }
  // Match simple currency: $49.99 or 49.99€
  if (/^[-+]?[$€£¥₫]\s*\d+(\.\d+)?$/.test(str) || /^[-+]?\d+(\.\d+)?\s*[$€£¥₫%]$/.test(str)) {
    return str.replace(/[$€£¥₫%\s]/g, '');
  }
  return str;
}

/**
 * Filters, renames, cleans, and deduplicates tabular data according to user options.
 */
export function prepareExportData(headers, rows, options = {}) {
  const {
    includedColumnIndices = headers.map((_, i) => i),
    searchQuery = '',
    deduplicate = false,
    cleanNumbers = false,
    trimWhitespace = true,
  } = options;

  const activeHeaders = includedColumnIndices.map((idx) => headers[idx] ?? `Column ${idx + 1}`);
  const query = searchQuery.trim().toLowerCase();
  const seen = new Set();
  const activeRows = [];

  for (const row of rows) {
    const projected = includedColumnIndices.map((idx) => {
      let val = row[idx] == null ? '' : String(row[idx]);
      if (trimWhitespace) val = val.replace(/\s+/g, ' ').trim();
      if (cleanNumbers) val = cleanNumericValue(val);
      return val;
    });

    if (query && !projected.some((cell) => cell.toLowerCase().includes(query))) {
      continue;
    }

    if (deduplicate) {
      const sig = JSON.stringify(projected);
      if (seen.has(sig)) continue;
      seen.add(sig);
    }

    activeRows.push(projected);
  }

  return { headers: activeHeaders, rows: activeRows };
}

/**
 * Generates RFC 4180 CSV with UTF-8 BOM so Excel opens Vietnamese/Unicode text cleanly.
 */
export function buildCsv(headers, rows) {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replaceAll('"', '""')}"`;
    }
    return str;
  };
  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

/**
 * Generates TSV ready to paste directly into Google Sheets or Microsoft Excel.
 */
export function buildTsv(headers, rows) {
  const clean = (val) => String(val ?? '').replace(/[\t\r\n]+/g, ' ').trim();
  const lines = [headers.map(clean).join('\t')];
  for (const row of rows) {
    lines.push(row.map(clean).join('\t'));
  }
  return lines.join('\n');
}

/**
 * Generates GitHub-Flavored Markdown table.
 */
export function buildMarkdownTable(headers, rows, includeWatermark = false, websiteUrl = '') {
  const esc = (val) => String(val ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
  const lines = [
    `| ${headers.map(esc).join(' | ')} |`,
    `| ${headers.map(() => ':---').join(' | ')} |`,
  ];
  for (const row of rows) {
    lines.push(`| ${row.map(esc).join(' | ')} |`);
  }
  if (includeWatermark && websiteUrl) {
    lines.push('', `> _Extracted locally with [TableSnap Local](${websiteUrl})_`);
  }
  return lines.join('\n');
}

/**
 * Generates structured JSON array of row objects.
 */
export function buildJson(headers, rows) {
  const records = rows.map((row) => {
    const obj = {};
    headers.forEach((h, i) => {
      const key = h || `col_${i + 1}`;
      obj[key] = row[i] ?? '';
    });
    return obj;
  });
  return JSON.stringify(records, null, 2);
}

/**
 * Generates SQL INSERT statements with safe identifier & string escaping.
 */
export function buildSqlInserts(headers, rows, tableName = 'extracted_data') {
  const safeTable = String(tableName || 'extracted_data')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'extracted_data';

  const cols = headers.map((h, i) => {
    const clean = String(h || `col_${i + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');
    return `"${clean || `col_${i + 1}`}"`;
  });

  const lines = [];
  for (const row of rows) {
    const vals = row.map((cell) => {
      const s = String(cell ?? '').trim();
      if (s === '') return 'NULL';
      if (/^-?\d+(\.\d+)?$/.test(s)) return s;
      return `'${s.replaceAll("'", "''")}'`;
    });
    lines.push(`INSERT INTO "${safeTable}" (${cols.join(', ')}) VALUES (${vals.join(', ')});`);
  }
  return lines.join('\n');
}

/**
 * Generates a real Microsoft Excel .xlsx binary buffer (Uint8Array).
 * Auto-calculates column widths, styles bold header row, and preserves numeric types.
 */
export function buildXlsxBytes(headers, rows, sheetName = 'TableSnap') {
  const safeSheet = escapeXml(String(sheetName || 'TableSnap').replace(/[\\/*?:[\]]/g, '').slice(0, 31) || 'Sheet1');

  // Compute column widths
  const colWidths = headers.map((h, colIdx) => {
    let maxLen = String(h ?? '').length;
    for (let r = 0; r < Math.min(rows.length, 200); r++) {
      const len = String(rows[r]?.[colIdx] ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    return Math.min(48, Math.max(10, maxLen + 3));
  });

  const colsXml = `<cols>${colWidths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('')}</cols>`;

  const xmlRows = [];
  // Row 1: Styled bold header
  const headerCells = headers
    .map((h, c) => {
      const ref = `${colIndexToLetter(c)}1`;
      return `<c r="${ref}" t="inlineStr" s="1"><is><t>${escapeXml(h)}</t></is></c>`;
    })
    .join('');
  xmlRows.push(`<row r="1">${headerCells}</row>`);

  // Data rows
  rows.forEach((row, rIdx) => {
    const rowNum = rIdx + 2;
    const cells = headers
      .map((_, c) => {
        const ref = `${colIndexToLetter(c)}${rowNum}`;
        const raw = row[c] == null ? '' : String(row[c]).trim();
        if (raw !== '' && /^-?\d+(\.\d+)?$/.test(raw) && Math.abs(Number(raw)) < 1e15) {
          return `<c r="${ref}"><v>${raw}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(raw)}</t></is></c>`;
      })
      .join('');
    xmlRows.push(`<row r="${rowNum}">${cells}</row>`);
  });

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${colsXml}
  <sheetData>${xmlRows.join('')}</sheetData>
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/></patternFill></fill>
  </fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${safeSheet}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  return buildZipStore([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: stylesXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml },
  ]);
}

export function slugifyFilename(name) {
  return (
    String(name || 'tablesnap-export')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'tablesnap-export'
  );
}
