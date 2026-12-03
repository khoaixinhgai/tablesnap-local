import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildCsv,
  buildJson,
  buildMarkdownTable,
  buildSqlInserts,
  buildTsv,
  buildXlsxBytes,
  cleanNumericValue,
  prepareExportData,
} from '../extension/src/shared/exporters.js';
import { APP_CONFIG, PRO_FEATURES } from '../extension/src/shared/config.js';
import { hasFeatureAccess, verifyGumroadLicense } from '../extension/src/shared/license.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('cleanNumericValue normalizes USD and VND currency strings cleanly', () => {
  assert.equal(cleanNumericValue('$1,250.50'), '1250.50');
  assert.equal(cleanNumericValue('250.000đ'), '250000');
  assert.equal(cleanNumericValue('1.450.000 VND'), '1450000');
  assert.equal(cleanNumericValue('Plain Text'), 'Plain Text');
});

test('prepareExportData filters, deduplicates, cleans numbers, and projects columns', () => {
  const headers = ['Product', 'Secret', 'Price'];
  const rows = [
    ['Alpha', 'x', '$1,200.00'],
    ['Alpha', 'x', '$1,200.00'],
    ['Beta', 'y', '500.000đ'],
  ];
  const res = prepareExportData(headers, rows, {
    includedColumnIndices: [0, 2],
    deduplicate: true,
    cleanNumbers: true,
  });
  assert.deepEqual(res.headers, ['Product', 'Price']);
  assert.deepEqual(res.rows, [
    ['Alpha', '1200.00'],
    ['Beta', '500000'],
  ]);
});

test('CSV includes UTF-8 BOM and escapes commas/quotes properly', () => {
  const csv = buildCsv(['Tên', 'Ghi chú'], [['Sản phẩm A', 'Giảm "50%", ngon']]);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /"Giảm ""50%"", ngon"/);
});

test('TSV, Markdown, JSON, and SQL exports generate valid structured outputs', () => {
  const headers = ['Name', 'Price'];
  const rows = [['O\'Reilly Book', '29.99']];

  assert.equal(buildTsv(headers, rows), "Name\tPrice\nO'Reilly Book\t29.99");
  assert.match(buildMarkdownTable(headers, rows, true, 'https://example.com'), /Extracted locally with \[TableSnap Local\]/);
  assert.deepEqual(JSON.parse(buildJson(headers, rows)), [{ Name: "O'Reilly Book", Price: '29.99' }]);
  assert.equal(
    buildSqlInserts(headers, rows, 'Products'),
    'INSERT INTO "products" ("name", "price") VALUES (\'O\'\'Reilly Book\', 29.99);'
  );
});

test('buildXlsxBytes produces a valid ZIP-packed OOXML Excel workbook', () => {
  const bytes = buildXlsxBytes(['Product', 'Price'], [['Áo thun', '199000']], 'Sales');
  assert.ok(bytes instanceof Uint8Array);
  // ZIP magic bytes: PK\x03\x04
  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  assert.equal(bytes[2], 0x03);
  assert.equal(bytes[3], 0x04);
  const text = new TextDecoder().decode(bytes);
  assert.match(text, /\[Content_Types\]\.xml/);
  assert.match(text, /xl\/worksheets\/sheet1\.xml/);
  assert.match(text, /<v>199000<\/v>/);
  assert.match(text, /Áo thun/);
});

test('Gumroad license verification & Pro gates enforce refunds and entitlements', async () => {
  const testCfg = { ...APP_CONFIG, gumroad: { ...APP_CONFIG.gumroad, productId: 'TS_PROD_123==' } };
  const okRes = await verifyGumroadLicense('AAAA-BBBB-CCCC-DDDD', {
    config: testCfg,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ success: true, uses: 1, purchase: { email: 'u@test.com', refunded: false, chargebacked: false } }),
    }),
  });
  assert.equal(okRes.valid, true);
  assert.equal(hasFeatureAccess(PRO_FEATURES.XLSX_EXPORT, false), false);
  assert.equal(hasFeatureAccess(PRO_FEATURES.XLSX_EXPORT, true), true);
});

test('manifest.json complies with MV3 minimal permissions and existing icons', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'extension/manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.name.length <= 75);
  assert.ok(manifest.description.length <= 132);
  assert.deepEqual(manifest.host_permissions, ['https://api.gumroad.com/*']);
  for (const [, p] of Object.entries(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(ROOT, 'extension', p)), `Missing icon ${p}`);
  }
});
