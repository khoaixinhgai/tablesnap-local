#!/usr/bin/env node
/**
 * Generates pixel-exact PNG icons (16, 48, 128) and 24-bit RGB Chrome Web Store
 * promotional graphics (440x280, 1280x800) for TableSnap Local.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ICON_SVG = path.join(ROOT, 'extension/icons/icon.svg');
const ICON_DIR = path.join(ROOT, 'extension/icons');
const ASSETS_DIR = path.join(ROOT, 'store-assets');

fs.mkdirSync(ASSETS_DIR, { recursive: true });

function renderPng(svgPath, pngPath, w, h, stripAlpha = false) {
  execFileSync('rsvg-convert', ['-w', String(w), '-h', String(h), '-o', pngPath, svgPath], { stdio: 'inherit' });
  if (stripAlpha) {
    // Ensure 24-bit RGB without alpha channel for Chrome Web Store screenshots/tiles
    execFileSync('magick', [pngPath, '-alpha', 'remove', '-alpha', 'off', `PNG24:${pngPath}`], { stdio: 'inherit' });
  }
}

for (const size of [16, 48, 128]) {
  renderPng(ICON_SVG, path.join(ICON_DIR, `icon-${size}.png`), size, size, false);
  console.log(`Generated extension/icons/icon-${size}.png`);
}

const promoSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="440" height="280" viewBox="0 0 440 280">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#052e16"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>
    <linearGradient id="acc" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#22c55e"/><stop offset="100%" stop-color="#10b981"/></linearGradient>
  </defs>
  <rect width="440" height="280" fill="url(#bg)"/>
  <rect x="28" y="28" width="52" height="52" rx="13" fill="#0f172a" stroke="#22c55e" stroke-width="2.5"/>
  <rect x="37" y="37" width="34" height="10" rx="3" fill="url(#acc)"/>
  <line x1="37" y1="56" x2="71" y2="56" stroke="#334155" stroke-width="2"/>
  <line x1="37" y1="67" x2="71" y2="67" stroke="#334155" stroke-width="2"/>
  <text x="94" y="51" fill="#f8fafc" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="22" font-weight="800">TableSnap Local</text>
  <text x="94" y="71" fill="#86efac" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="13" font-weight="600">100% Local · Zero Cloud</text>
  <text x="28" y="130" fill="#f8fafc" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="24" font-weight="800">Web Tables → Excel</text>
  <text x="28" y="158" fill="#cbd5e1" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="15">1-Click Export to .xlsx, CSV,</text>
  <text x="28" y="180" fill="#cbd5e1" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="15">Google Sheets, Markdown &amp; SQL</text>
  <rect x="28" y="214" width="136" height="34" rx="8" fill="url(#acc)"/>
  <text x="96" y="236" text-anchor="middle" fill="#052e16" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="13" font-weight="800">Alt+Shift+T Snap</text>
  <rect x="176" y="214" width="128" height="34" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
  <text x="240" y="236" text-anchor="middle" fill="#86efac" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="13" font-weight="700">No Login Needed</text>
</svg>`;

const pPath = path.join(ASSETS_DIR, 'promo.svg');
fs.writeFileSync(pPath, promoSvg);
renderPng(pPath, path.join(ASSETS_DIR, 'small-promo-440x280.png'), 440, 280, true);
fs.unlinkSync(pPath);

const shot1Svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
  <defs>
    <linearGradient id="sbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#052e16"/><stop offset="55%" stop-color="#070b14"/><stop offset="100%" stop-color="#0f172a"/></linearGradient>
    <linearGradient id="gbtn" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#22c55e"/><stop offset="100%" stop-color="#10b981"/></linearGradient>
  </defs>
  <rect width="1280" height="800" fill="url(#sbg)"/>
  <text x="56" y="64" fill="#f8fafc" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="34" font-weight="800">Extract Any Webpage Table or List to Clean Excel (.xlsx)</text>
  <text x="56" y="96" fill="#94a3b8" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="18">Rename &amp; hide columns, filter rows, remove duplicates, clean currency numbers, and merge pages — 100% local.</text>

  <!-- Studio window -->
  <rect x="56" y="126" width="1168" height="630" rx="16" fill="#0f172a" stroke="#334155" stroke-width="2"/>
  <rect x="56" y="126" width="1168" height="56" rx="16" fill="#111827"/>
  <rect x="56" y="164" width="1168" height="18" fill="#111827"/>
  <line x1="56" y1="182" x2="1224" y2="182" stroke="#1e293b" stroke-width="1.5"/>

  <rect x="78" y="139" width="320" height="30" rx="8" fill="#1e293b"/>
  <text x="92" y="159" fill="#f8fafc" font-family="-apple-system, Helvetica, sans-serif" font-size="14" font-weight="700">Q4 SaaS Pricing Benchmark (48 rows)</text>
  <rect x="410" y="141" width="128" height="26" rx="13" fill="#052e16" stroke="#22c55e"/>
  <text x="474" y="159" text-anchor="middle" fill="#86efac" font-family="-apple-system, Helvetica, sans-serif" font-size="12" font-weight="700">48 rows × 5 cols</text>

  <rect x="742" y="139" width="136" height="30" rx="8" fill="#1e293b" stroke="#334155"/>
  <text x="810" y="159" text-anchor="middle" fill="#e2e8f0" font-family="-apple-system, Helvetica, sans-serif" font-size="13" font-weight="600">Copy for Sheets</text>
  <rect x="888" y="139" width="126" height="30" rx="8" fill="#1e293b" stroke="#334155"/>
  <text x="951" y="159" text-anchor="middle" fill="#e2e8f0" font-family="-apple-system, Helvetica, sans-serif" font-size="13" font-weight="600">Download CSV</text>
  <rect x="1024" y="139" width="180" height="30" rx="8" fill="url(#gbtn)"/>
  <text x="1114" y="159" text-anchor="middle" fill="#052e16" font-family="-apple-system, Helvetica, sans-serif" font-size="13" font-weight="800">Download Excel (.xlsx)</text>

  <!-- Cleaning toolbar -->
  <rect x="56" y="182" width="1168" height="48" fill="#0f172a"/>
  <line x1="56" y1="230" x2="1224" y2="230" stroke="#1e293b" stroke-width="1.5"/>
  <rect x="78" y="192" width="230" height="28" rx="7" fill="#070b14" stroke="#334155"/>
  <text x="92" y="211" fill="#64748b" font-family="-apple-system, Helvetica, sans-serif" font-size="12.5">Filter rows by keyword…</text>
  <rect x="322" y="192" width="156" height="28" rx="7" fill="#162033" stroke="#22c55e"/>
  <text x="338" y="211" fill="#86efac" font-family="-apple-system, Helvetica, sans-serif" font-size="12" font-weight="600">✓ Deduplicate Rows</text>
  <rect x="490" y="192" width="196" height="28" rx="7" fill="#162033" stroke="#22c55e"/>
  <text x="506" y="211" fill="#86efac" font-family="-apple-system, Helvetica, sans-serif" font-size="12" font-weight="600">✓ Clean Currency/Numbers</text>
  <rect x="860" y="192" width="176" height="28" rx="7" fill="#162033" stroke="#334155"/>
  <text x="948" y="211" text-anchor="middle" fill="#e2e8f0" font-family="-apple-system, Helvetica, sans-serif" font-size="12" font-weight="600">+ Multi-Page Queue</text>
  <rect x="1046" y="192" width="76" height="28" rx="7" fill="#162033" stroke="#334155"/>
  <text x="1084" y="211" text-anchor="middle" fill="#e2e8f0" font-family="-apple-system, Helvetica, sans-serif" font-size="12" font-weight="600">JSON</text>
  <rect x="1132" y="192" width="72" height="28" rx="7" fill="#162033" stroke="#334155"/>
  <text x="1168" y="211" text-anchor="middle" fill="#e2e8f0" font-family="-apple-system, Helvetica, sans-serif" font-size="12" font-weight="600">SQL</text>

  <!-- Spreadsheet preview grid -->
  <rect x="78" y="250" width="1124" height="442" rx="10" fill="#070b14" stroke="#1e293b"/>
  <!-- Header row -->
  <rect x="78" y="250" width="1124" height="44" rx="10" fill="#162033"/>
  <g font-family="-apple-system, Helvetica, sans-serif" font-size="13.5" font-weight="700" fill="#f8fafc">
    <text x="102" y="277">#</text>
    <text x="150" y="277" fill="#4ade80">☑ Product Name</text>
    <text x="410" y="277" fill="#4ade80">☑ Category</text>
    <text x="610" y="277" fill="#4ade80">☑ Monthly Price</text>
    <text x="810" y="277" fill="#4ade80">☑ Rating</text>
    <text x="970" y="277" fill="#4ade80">☑ Active Users</text>
  </g>
  <!-- Grid rows -->
  <g font-family="-apple-system, Helvetica, sans-serif" font-size="14" fill="#cbd5e1">
    <line x1="78" y1="294" x2="1202" y2="294" stroke="#334155"/>
    <text x="102" y="328" fill="#64748b">1</text><text x="150" y="328" fill="#f8fafc" font-weight="600">Linear Pro</text><text x="410" y="328">Issue Tracking</text><text x="610" y="328" fill="#86efac" font-family="Menlo, monospace">14.00</text><text x="810" y="328">4.9 / 5</text><text x="970" y="328" font-family="Menlo, monospace">125000</text>
    <line x1="78" y1="348" x2="1202" y2="348" stroke="#1e293b"/>
    <rect x="78" y="349" width="1124" height="52" fill="#0f172a"/>
    <text x="102" y="381" fill="#64748b">2</text><text x="150" y="381" fill="#f8fafc" font-weight="600">Notion Plus</text><text x="410" y="381">Knowledge Base</text><text x="610" y="381" fill="#86efac" font-family="Menlo, monospace">10.00</text><text x="810" y="381">4.8 / 5</text><text x="970" y="381" font-family="Menlo, monospace">480000</text>
    <line x1="78" y1="402" x2="1202" y2="402" stroke="#1e293b"/>
    <text x="102" y="435" fill="#64748b">3</text><text x="150" y="435" fill="#f8fafc" font-weight="600">Figma Professional</text><text x="410" y="435">UI Design</text><text x="610" y="435" fill="#86efac" font-family="Menlo, monospace">15.00</text><text x="810" y="435">4.9 / 5</text><text x="970" y="435" font-family="Menlo, monospace">310000</text>
    <line x1="78" y1="456" x2="1202" y2="456" stroke="#1e293b"/>
    <rect x="78" y="457" width="1124" height="52" fill="#0f172a"/>
    <text x="102" y="489" fill="#64748b">4</text><text x="150" y="489" fill="#f8fafc" font-weight="600">Raycast Pro</text><text x="410" y="489">Productivity</text><text x="610" y="489" fill="#86efac" font-family="Menlo, monospace">8.00</text><text x="810" y="489">4.9 / 5</text><text x="970" y="489" font-family="Menlo, monospace">95000</text>
    <line x1="78" y1="510" x2="1202" y2="510" stroke="#1e293b"/>
    <text x="102" y="543" fill="#64748b">5</text><text x="150" y="543" fill="#f8fafc" font-weight="600">Airtable Team</text><text x="410" y="543">Database</text><text x="610" y="543" fill="#86efac" font-family="Menlo, monospace">20.00</text><text x="810" y="543">4.7 / 5</text><text x="970" y="543" font-family="Menlo, monospace">240000</text>
    <line x1="78" y1="564" x2="1202" y2="564" stroke="#1e293b"/>
    <rect x="78" y="565" width="1124" height="52" fill="#0f172a"/>
    <text x="102" y="597" fill="#64748b">6</text><text x="150" y="597" fill="#f8fafc" font-weight="600">Vercel Pro</text><text x="410" y="597">Cloud Hosting</text><text x="610" y="597" fill="#86efac" font-family="Menlo, monospace">20.00</text><text x="810" y="597">4.8 / 5</text><text x="970" y="597" font-family="Menlo, monospace">190000</text>
  </g>
  <text x="96" y="730" fill="#94a3b8" font-family="-apple-system, Helvetica, sans-serif" font-size="13">100% local processing · UTF-8 Unicode safe · Zero data uploaded</text>
</svg>`;

const s1Path = path.join(ASSETS_DIR, 's1.svg');
fs.writeFileSync(s1Path, shot1Svg);
renderPng(s1Path, path.join(ASSETS_DIR, 'screenshot-1-1280x800.png'), 1280, 800, true);
fs.unlinkSync(s1Path);

const shot2Svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800" viewBox="0 0 1280 800">
  <defs>
    <linearGradient id="s2bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#070b14"/><stop offset="100%" stop-color="#052e16"/></linearGradient>
    <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#22c55e"/><stop offset="100%" stop-color="#10b981"/></linearGradient>
  </defs>
  <rect width="1280" height="800" fill="url(#s2bg)"/>
  <text x="640" y="86" text-anchor="middle" fill="#f8fafc" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="38" font-weight="800">Works on Tables, Grids &amp; Product Lists — Zero Cloud</text>
  <text x="640" y="122" text-anchor="middle" fill="#94a3b8" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="19">Built for analysts, sales teams, marketers, researchers, and e-commerce sellers.</text>

  <rect x="72" y="176" width="356" height="530" rx="18" fill="#0f172a" stroke="#1e293b" stroke-width="2"/>
  <rect x="98" y="206" width="112" height="30" rx="15" fill="#22c55e" fill-opacity="0.16"/>
  <text x="154" y="226" text-anchor="middle" fill="#86efac" font-family="-apple-system, Helvetica, sans-serif" font-size="12" font-weight="700">SMART SCAN</text>
  <text x="98" y="274" fill="#f8fafc" font-family="-apple-system, Helvetica, sans-serif" font-size="24" font-weight="800">Any Website</text>
  <g font-family="-apple-system, Helvetica, sans-serif" font-size="15.5" fill="#e2e8f0">
    <text x="98" y="346">✓ Standard HTML tables</text>
    <text x="98" y="388">✓ React / ARIA data grids</text>
    <text x="98" y="430">✓ Product &amp; directory cards</text>
    <text x="98" y="472">✓ Live green hover highlight</text>
    <text x="98" y="514">✓ Minimal activeTab access</text>
    <text x="98" y="556">✓ No &lt;all_urls&gt; permissions</text>
  </g>

  <rect x="462" y="176" width="356" height="530" rx="18" fill="#0f172a" stroke="#22c55e" stroke-width="2"/>
  <rect x="488" y="206" width="124" height="30" rx="15" fill="#22c55e" fill-opacity="0.2"/>
  <text x="550" y="226" text-anchor="middle" fill="#86efac" font-family="-apple-system, Helvetica, sans-serif" font-size="12" font-weight="700">DATA CLEANER</text>
  <text x="488" y="274" fill="#f8fafc" font-family="-apple-system, Helvetica, sans-serif" font-size="24" font-weight="800">Clean in Seconds</text>
  <g font-family="-apple-system, Helvetica, sans-serif" font-size="15.5" fill="#e2e8f0">
    <text x="488" y="346">✓ Rename &amp; hide columns</text>
    <text x="488" y="388">✓ Live keyword row filter</text>
    <text x="488" y="430">✓ 1-click deduplicate rows</text>
    <text x="488" y="472">✓ Strip $, €, VND formatting</text>
    <text x="488" y="514">✓ Multi-Page Merge Queue</text>
    <text x="488" y="556">✓ UTF-8 Vietnamese safe</text>
  </g>
  <rect x="488" y="628" width="304" height="44" rx="10" fill="url(#g2)"/>
  <text x="640" y="656" text-anchor="middle" fill="#052e16" font-family="-apple-system, Helvetica, sans-serif" font-size="15" font-weight="800">Free Core · Optional $9 Pro</text>

  <rect x="852" y="176" width="356" height="530" rx="18" fill="#0f172a" stroke="#1e293b" stroke-width="2"/>
  <rect x="878" y="206" width="120" height="30" rx="15" fill="#38bdf8" fill-opacity="0.18"/>
  <text x="938" y="226" text-anchor="middle" fill="#7dd3fc" font-family="-apple-system, Helvetica, sans-serif" font-size="12" font-weight="700">6 FORMATS</text>
  <text x="878" y="274" fill="#f8fafc" font-family="-apple-system, Helvetica, sans-serif" font-size="24" font-weight="800">Export Anywhere</text>
  <g font-family="-apple-system, Helvetica, sans-serif" font-size="15.5" fill="#e2e8f0">
    <text x="878" y="346">✓ Real Excel (.xlsx) files</text>
    <text x="878" y="388">✓ Paste to Google Sheets</text>
    <text x="878" y="430">✓ UTF-8 BOM CSV files</text>
    <text x="878" y="472">✓ GitHub Markdown tables</text>
    <text x="878" y="514">✓ Structured JSON arrays</text>
    <text x="878" y="556">✓ SQL INSERT statements</text>
  </g>
</svg>`;

const s2Path = path.join(ASSETS_DIR, 's2.svg');
fs.writeFileSync(s2Path, shot2Svg);
renderPng(s2Path, path.join(ASSETS_DIR, 'screenshot-2-1280x800.png'), 1280, 800, true);
fs.unlinkSync(s2Path);
console.log('Generated all TableSnap Local store assets!');
