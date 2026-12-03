/**
 * TableSnap Local — On-Demand Active Tab Table & Smart List Scanner
 *
 * Uses activeTab + chrome.scripting.executeScript (NO <all_urls> permission required).
 */

import { getLicenseStatus } from './license.js';
import { saveDataset } from './storage.js';

const RESTRICTED_PROTOCOLS = ['chrome:', 'chrome-extension:', 'edge:', 'about:', 'devtools:', 'view-source:'];

export function isRestrictedUrl(url) {
  if (!url) return false;
  if (RESTRICTED_PROTOCOLS.some((p) => url.startsWith(p))) return true;
  if (url.startsWith('https://chromewebstore.google.com') || url.startsWith('https://chrome.google.com/webstore')) {
    return true;
  }
  return false;
}

/**
 * Self-contained DOM extractor executed inside the active tab.
 * Extracts:
 * 1. Standard HTML <table> elements (with colspan expansion & header detection)
 * 2. ARIA [role="table"] and [role="grid"] widgets (Notion, Airtable, React DataGrid, Jira)
 * 3. Repeated sibling card/list containers (e-commerce products, directories, job boards)
 */
function scanPageTablesInTab(maxRows) {
  const cleanText = (el) =>
    String(el?.innerText || el?.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();

  const isVisible = (el) => {
    if (!el || !el.getBoundingClientRect) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  };

  const results = [];
  let uidCounter = 1;

  // Tag elements with temporary data attribute for live hover highlighting
  const tagElement = (el) => {
    const id = `ts_${uidCounter++}`;
    el.setAttribute('data-tablesnap-id', id);
    return id;
  };

  // 1. Standard <table> elements
  const htmlTables = Array.from(document.querySelectorAll('table'));
  for (const table of htmlTables) {
    if (!isVisible(table)) continue;
    const trs = Array.from(table.querySelectorAll('tr')).filter((tr) => tr.closest('table') === table);
    if (trs.length < 2) continue;

    const matrix = [];
    for (const tr of trs.slice(0, maxRows + 1)) {
      const cells = Array.from(tr.children).filter((c) => c.tagName === 'TH' || c.tagName === 'TD');
      if (cells.length === 0) continue;
      const row = [];
      for (const cell of cells) {
        const text = cleanText(cell);
        const span = Math.min(10, Math.max(1, Number(cell.getAttribute('colspan') || 1)));
        for (let s = 0; s < span; s++) row.push(s === 0 ? text : '');
      }
      if (row.some((v) => v.length > 0)) {
        matrix.push({ isHeaderRow: cells.every((c) => c.tagName === 'TH') || tr.parentElement?.tagName === 'THEAD', row });
      }
    }

    if (matrix.length < 2) continue;
    const colCount = Math.max(...matrix.map((m) => m.row.length));
    if (colCount < 2) continue;

    const normalizeRow = (r) => {
      const out = r.slice(0, colCount);
      while (out.length < colCount) out.push('');
      return out;
    };

    const firstIsHeader = matrix[0].isHeaderRow || matrix.length >= 2;
    const headers = firstIsHeader
      ? normalizeRow(matrix[0].row).map((h, i) => h || `Column ${i + 1}`)
      : Array.from({ length: colCount }, (_, i) => `Column ${i + 1}`);
    const dataRows = (firstIsHeader ? matrix.slice(1) : matrix).map((m) => normalizeRow(m.row));

    if (dataRows.length === 0) continue;

    const caption = cleanText(table.querySelector('caption'));
    const ariaLabel = table.getAttribute('aria-label') || '';
    const title = caption || ariaLabel || `Table #${results.length + 1} (${headers.slice(0, 3).join(', ')})`;

    results.push({
      domId: tagElement(table),
      kind: 'table',
      title: title.slice(0, 80),
      headers,
      rows: dataRows,
      rowCount: dataRows.length,
      colCount,
    });
  }

  // 2. ARIA [role="table"] and [role="grid"]
  const ariaTables = Array.from(document.querySelectorAll('[role="table"], [role="grid"]'));
  for (const grid of ariaTables) {
    if (grid.tagName === 'TABLE' || !isVisible(grid)) continue;
    const rowEls = Array.from(grid.querySelectorAll('[role="row"]')).slice(0, maxRows + 1);
    if (rowEls.length < 2) continue;

    const parsed = [];
    for (const rEl of rowEls) {
      const cellEls = Array.from(rEl.querySelectorAll('[role="columnheader"], [role="gridcell"], [role="cell"]'));
      if (cellEls.length < 2) continue;
      parsed.push({
        isHeader: cellEls.every((c) => c.getAttribute('role') === 'columnheader'),
        row: cellEls.map(cleanText),
      });
    }
    if (parsed.length < 2) continue;
    const colCount = Math.max(...parsed.map((p) => p.row.length));
    const norm = (r) => {
      const out = r.slice(0, colCount);
      while (out.length < colCount) out.push('');
      return out;
    };
    const headers = norm(parsed[0].row).map((h, i) => h || `Column ${i + 1}`);
    const dataRows = parsed.slice(1).map((p) => norm(p.row));

    results.push({
      domId: tagElement(grid),
      kind: 'table',
      title: (grid.getAttribute('aria-label') || `Grid #${results.length + 1}`).slice(0, 80),
      headers,
      rows: dataRows,
      rowCount: dataRows.length,
      colCount,
    });
  }

  // 3. Smart Repeated List / Card Grid Detector (Pro feature in UI, scanned locally)
  const seenContainers = new Set();
  const candidates = Array.from(document.querySelectorAll('ul, ol, section, main, div'));
  for (const container of candidates) {
    if (results.filter((r) => r.kind === 'list').length >= 6) break;
    if (seenContainers.has(container) || !isVisible(container)) continue;
    if (container.closest('table, nav, header, footer')) continue;

    const children = Array.from(container.children).filter(
      (ch) => isVisible(ch) && ch.tagName !== 'SCRIPT' && ch.tagName !== 'STYLE'
    );
    if (children.length < 4 || children.length > 500) continue;

    // Check structural similarity among direct children (same tag & similar class count)
    const sigCounts = new Map();
    for (const ch of children) {
      const firstClass = (typeof ch.className === 'string' ? ch.className.trim().split(/\s+/)[0] : '') || '';
      const sig = `${ch.tagName}.${firstClass}`;
      sigCounts.set(sig, (sigCounts.get(sig) || 0) + 1);
    }
    let dominantSig = '';
    let dominantCount = 0;
    for (const [sig, count] of sigCounts.entries()) {
      if (count > dominantCount) {
        dominantSig = sig;
        dominantCount = count;
      }
    }
    if (dominantCount < 4 || dominantCount / children.length < 0.65) continue;

    const matchedItems = children.filter((ch) => {
      const firstClass = (typeof ch.className === 'string' ? ch.className.trim().split(/\s+/)[0] : '') || '';
      return `${ch.tagName}.${firstClass}` === dominantSig;
    });

    // Extract text lines + primary link per card
    const extracted = [];
    let maxCols = 0;
    for (const item of matchedItems.slice(0, maxRows)) {
      const rawLines = (item.innerText || '')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && l.length <= 240);
      if (rawLines.length < 2) continue;
      const uniqueLines = [];
      for (const l of rawLines) {
        if (!uniqueLines.includes(l)) uniqueLines.push(l);
        if (uniqueLines.length >= 8) break;
      }
      const link = item.querySelector('a[href]');
      const href = link?.href && link.href.startsWith('http') ? link.href : '';
      const row = href ? [...uniqueLines, href] : uniqueLines;
      maxCols = Math.max(maxCols, row.length);
      extracted.push(row);
    }

    if (extracted.length < 4 || maxCols < 2) continue;

    // Avoid nested duplicates
    seenContainers.add(container);
    const hasLinkCol = extracted.some((r) => r[r.length - 1]?.startsWith('http'));
    const headers = Array.from({ length: maxCols }, (_, i) => {
      if (i === 0) return 'Title / Field 1';
      if (hasLinkCol && i === maxCols - 1) return 'Link URL';
      return `Field ${i + 1}`;
    });
    const rows = extracted.map((r) => {
      const out = r.slice(0, maxCols);
      while (out.length < maxCols) out.push('');
      return out;
    });

    results.push({
      domId: tagElement(container),
      kind: 'list',
      title: `Detected List (${rows.length} items · ${maxCols} fields)`,
      headers,
      rows,
      rowCount: rows.length,
      colCount: maxCols,
    });
  }

  return {
    pageTitle: document.title || window.location.hostname || 'Webpage',
    pageUrl: window.location.href,
    items: results,
  };
}

/**
 * Scans the active tab and returns all detected tables and smart lists.
 */
export async function scanActiveTab(tab) {
  if (!tab || typeof tab.id !== 'number') {
    throw new Error('No active browser tab found.');
  }
  if (isRestrictedUrl(tab.url)) {
    throw new Error('Chrome restricts extensions on internal pages (chrome://, Web Store). Switch to any regular webpage.');
  }

  const results = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: scanPageTablesInTab,
    args: [5000],
  });

  return results?.[0]?.result || { pageTitle: tab.title || 'Page', pageUrl: tab.url || '', items: [] };
}

/**
 * Briefly highlights a detected table/list on the active webpage when hovered in popup.
 */
export async function highlightDomElement(tabId, domId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      func: (targetId) => {
        const prev = document.querySelectorAll('[data-tablesnap-hl]');
        prev.forEach((el) => {
          el.style.outline = el.getAttribute('data-tablesnap-prev-outline') || '';
          el.removeAttribute('data-tablesnap-hl');
        });
        if (!targetId) return;
        const el = document.querySelector(`[data-tablesnap-id="${CSS.escape(targetId)}"]`);
        if (!el) return;
        el.setAttribute('data-tablesnap-prev-outline', el.style.outline || '');
        el.setAttribute('data-tablesnap-hl', '1');
        el.style.outline = '3px solid #22c55e';
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      },
      args: [domId || ''],
    });
  } catch {
    // Ignore if tab closed
  }
}

/**
 * Saves an extracted table/list locally and opens TableSnap Studio.
 */
export async function openDatasetInStudio(item, pageMeta) {
  const { isPro } = await getLicenseStatus();
  const id = `ds_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const dataset = {
    id,
    createdAt: new Date().toISOString(),
    title: item.title || pageMeta.pageTitle || 'Extracted Table',
    sourceUrl: pageMeta.pageUrl || '',
    sourceTitle: pageMeta.pageTitle || '',
    kind: item.kind || 'table',
    headers: item.headers || [],
    rows: item.rows || [],
  };
  await saveDataset(dataset, isPro);
  const url = chrome.runtime.getURL(`src/studio/studio.html?id=${encodeURIComponent(id)}`);
  await chrome.tabs.create({ url });
  return dataset;
}
