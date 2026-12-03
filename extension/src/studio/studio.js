/**
 * TableSnap Local — Interactive Spreadsheet Studio Controller
 */

import { APP_CONFIG, PRO_FEATURES } from '../shared/config.js';
import {
  buildCsv,
  buildJson,
  buildMarkdownTable,
  buildSqlInserts,
  buildTsv,
  buildXlsxBytes,
  prepareExportData,
  slugifyFilename,
} from '../shared/exporters.js';
import { activateLicenseKey, deactivateLicense, getLicenseStatus, hasFeatureAccess } from '../shared/license.js';
import { appendToMergeQueue, getDataset, listDatasetSummaries } from '../shared/storage.js';

const MAX_PREVIEW_ROWS = 250;

const el = {
  titleInput: document.getElementById('dataset-title'),
  statsPill: document.getElementById('stats-pill'),
  btnPro: document.getElementById('btn-pro'),
  btnCopyTsv: document.getElementById('btn-copy-tsv'),
  btnDlCsv: document.getElementById('btn-dl-csv'),
  btnDlXlsx: document.getElementById('btn-dl-xlsx'),
  btnAppendMerge: document.getElementById('btn-append-merge'),
  btnCopyMd: document.getElementById('btn-copy-md'),
  btnDlJson: document.getElementById('btn-dl-json'),
  btnCopySql: document.getElementById('btn-copy-sql'),
  rowSearch: document.getElementById('row-search'),
  optDedup: document.getElementById('opt-dedup'),
  optNumbers: document.getElementById('opt-numbers'),
  tableHead: document.getElementById('table-head'),
  tableBody: document.getElementById('table-body'),
  missingState: document.getElementById('missing-state'),
  previewNote: document.getElementById('preview-note'),
  sourceLabel: document.getElementById('source-label'),
  toast: document.getElementById('toast'),
  proDialog: document.getElementById('pro-dialog'),
  proReason: document.getElementById('pro-reason'),
  btnClosePro: document.getElementById('btn-close-pro'),
  studioProActive: document.getElementById('studio-pro-active'),
  studioProUpgrade: document.getElementById('studio-pro-upgrade'),
  studioProEmail: document.getElementById('studio-pro-email'),
  studioBuyLink: document.getElementById('studio-buy-link'),
  studioKeyInput: document.getElementById('studio-key-input'),
  studioKeyFeedback: document.getElementById('studio-key-feedback'),
  btnStudioActivate: document.getElementById('btn-studio-activate'),
  btnStudioDeactivate: document.getElementById('btn-studio-deactivate'),
  btnStudioDone: document.getElementById('btn-studio-done'),
};

let dataset = null;
let editableHeaders = [];
let includedCols = [];
let isPro = false;
let currentLicense = null;
let toastTimer = null;

function showToast(msg) {
  el.toast.textContent = msg;
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.toast.hidden = true), 2400);
}

function openProModal(reason = '') {
  el.studioKeyFeedback.textContent = '';
  if (reason && !isPro) {
    el.proReason.textContent = reason;
    el.proReason.hidden = false;
  } else {
    el.proReason.hidden = true;
  }
  el.proDialog.showModal();
}

function applyProUI() {
  if (isPro) {
    el.btnPro.textContent = 'PRO Lifetime';
    el.btnPro.classList.add('is-pro');
    el.studioProActive.hidden = false;
    el.studioProUpgrade.hidden = true;
    el.studioProEmail.textContent = currentLicense?.email
      ? `Licensed to ${currentLicense.email}`
      : 'Verified Gumroad License';
  } else {
    el.btnPro.textContent = `Free · Unlock Pro (${APP_CONFIG.gumroad.priceDisplay})`;
    el.btnPro.classList.remove('is-pro');
    el.studioProActive.hidden = true;
    el.studioProUpgrade.hidden = false;
  }

  for (const id of ['xlsx-tag', 'dedup-tag', 'num-tag', 'merge-tag', 'json-tag', 'sql-tag']) {
    const tag = document.getElementById(id);
    if (tag) tag.hidden = isPro;
  }
}

function getPrepared() {
  if (!dataset) return { headers: [], rows: [] };
  const includedIndices = includedCols
    .map((inc, idx) => (inc ? idx : -1))
    .filter((idx) => idx >= 0);

  return prepareExportData(editableHeaders, dataset.rows || [], {
    includedColumnIndices: includedIndices,
    searchQuery: el.rowSearch.value,
    deduplicate: isPro && el.optDedup.checked,
    cleanNumbers: isPro && el.optNumbers.checked,
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderTable() {
  if (!dataset) return;
  const prepared = getPrepared();
  const activeColCount = prepared.headers.length;
  el.statsPill.textContent = `${prepared.rows.length} rows × ${activeColCount} cols`;

  // Header row (editable names + include checkboxes)
  el.tableHead.replaceChildren();
  const headTr = document.createElement('tr');
  const numTh = document.createElement('th');
  numTh.className = 'row-num';
  numTh.textContent = '#';
  headTr.appendChild(numTh);

  editableHeaders.forEach((colName, idx) => {
    const th = document.createElement('th');
    if (!includedCols[idx]) th.className = 'col-excluded';
    const wrap = document.createElement('div');
    wrap.className = 'col-head-wrap';

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = includedCols[idx];
    cb.title = 'Include column in export';
    cb.addEventListener('change', () => {
      includedCols[idx] = cb.checked;
      renderTable();
    });

    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'col-name-input';
    inp.value = colName;
    inp.addEventListener('input', () => {
      editableHeaders[idx] = inp.value;
    });

    wrap.append(cb, inp);
    th.appendChild(wrap);
    headTr.appendChild(th);
  });
  el.tableHead.appendChild(headTr);

  // Body rows (cap visual preview at 250 rows for snappy 60fps UI; exports always include ALL rows)
  el.tableBody.replaceChildren();
  const displayRows = prepareExportData(editableHeaders, dataset.rows || [], {
    includedColumnIndices: editableHeaders.map((_, i) => i),
    searchQuery: el.rowSearch.value,
    deduplicate: isPro && el.optDedup.checked,
    cleanNumbers: isPro && el.optNumbers.checked,
  }).rows;

  const slice = displayRows.slice(0, MAX_PREVIEW_ROWS);
  slice.forEach((row, rIdx) => {
    const tr = document.createElement('tr');
    const numTd = document.createElement('td');
    numTd.className = 'row-num';
    numTd.textContent = String(rIdx + 1);
    tr.appendChild(numTd);

    row.forEach((val, cIdx) => {
      const td = document.createElement('td');
      if (!includedCols[cIdx]) td.className = 'col-excluded';
      td.textContent = val;
      tr.appendChild(td);
    });
    el.tableBody.appendChild(tr);
  });

  if (displayRows.length > MAX_PREVIEW_ROWS) {
    el.previewNote.hidden = false;
    el.previewNote.textContent = `Showing first ${MAX_PREVIEW_ROWS} of ${displayRows.length} rows in preview. Exports include all ${displayRows.length} rows.`;
  } else {
    el.previewNote.hidden = true;
  }
}

function bindEvents() {
  el.rowSearch.addEventListener('input', renderTable);

  el.optDedup.addEventListener('change', () => {
    if (el.optDedup.checked && !hasFeatureAccess(PRO_FEATURES.DATA_CLEANING, isPro)) {
      el.optDedup.checked = false;
      openProModal('Automatic Row Deduplication unlocks with TableSnap Local Pro ($9 one-time).');
      return;
    }
    renderTable();
  });

  el.optNumbers.addEventListener('change', () => {
    if (el.optNumbers.checked && !hasFeatureAccess(PRO_FEATURES.DATA_CLEANING, isPro)) {
      el.optNumbers.checked = false;
      openProModal('Currency & Number Cleaning unlocks with TableSnap Local Pro ($9 one-time).');
      return;
    }
    renderTable();
  });

  el.btnCopyTsv.addEventListener('click', async () => {
    const { headers, rows } = getPrepared();
    await navigator.clipboard.writeText(buildTsv(headers, rows));
    showToast(`Copied ${rows.length} rows! Press Cmd/Ctrl+V inside Google Sheets or Excel.`);
  });

  el.btnDlCsv.addEventListener('click', () => {
    const { headers, rows } = getPrepared();
    const csv = buildCsv(headers, rows);
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${slugifyFilename(el.titleInput.value)}.csv`);
    showToast('UTF-8 CSV downloaded!');
  });

  el.btnCopyMd.addEventListener('click', async () => {
    const { headers, rows } = getPrepared();
    const md = buildMarkdownTable(headers, rows, !isPro, APP_CONFIG.websiteUrl);
    await navigator.clipboard.writeText(md);
    showToast('Markdown table copied to clipboard!');
  });

  el.btnDlXlsx.addEventListener('click', () => {
    if (!hasFeatureAccess(PRO_FEATURES.XLSX_EXPORT, isPro)) {
      openProModal('Styled Microsoft Excel (.xlsx) export unlocks with TableSnap Local Pro ($9 lifetime).');
      return;
    }
    const { headers, rows } = getPrepared();
    const bytes = buildXlsxBytes(headers, rows, el.titleInput.value || 'TableSnap');
    downloadBlob(
      new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      `${slugifyFilename(el.titleInput.value)}.xlsx`
    );
    showToast('Excel (.xlsx) workbook downloaded!');
  });

  el.btnDlJson.addEventListener('click', () => {
    if (!hasFeatureAccess(PRO_FEATURES.JSON_SQL_EXPORT, isPro)) {
      openProModal('Structured JSON export unlocks with TableSnap Local Pro ($9 lifetime).');
      return;
    }
    const { headers, rows } = getPrepared();
    downloadBlob(
      new Blob([buildJson(headers, rows)], { type: 'application/json;charset=utf-8' }),
      `${slugifyFilename(el.titleInput.value)}.json`
    );
    showToast('JSON file downloaded!');
  });

  el.btnCopySql.addEventListener('click', async () => {
    if (!hasFeatureAccess(PRO_FEATURES.JSON_SQL_EXPORT, isPro)) {
      openProModal('SQL INSERT export unlocks with TableSnap Local Pro ($9 lifetime).');
      return;
    }
    const { headers, rows } = getPrepared();
    await navigator.clipboard.writeText(buildSqlInserts(headers, rows, slugifyFilename(el.titleInput.value)));
    showToast(`Copied ${rows.length} SQL INSERT statements!`);
  });

  el.btnAppendMerge.addEventListener('click', async () => {
    if (!hasFeatureAccess(PRO_FEATURES.MULTI_PAGE_MERGE, isPro)) {
      openProModal('Multi-Page Merge Queue lets you combine Page 1 + Page 2 + Page 3 into one Excel file (Pro $9 lifetime).');
      return;
    }
    const { headers, rows } = getPrepared();
    const queue = await appendToMergeQueue(headers, rows, el.titleInput.value);
    showToast(`Appended! Queue now has ${queue.rows.length} rows across ${queue.pagesMerged} pages.`);
  });

  el.btnPro.addEventListener('click', () => openProModal(''));
  el.btnClosePro.addEventListener('click', () => el.proDialog.close());
  el.btnStudioDone.addEventListener('click', () => el.proDialog.close());
  el.proDialog.addEventListener('click', (e) => {
    if (e.target === el.proDialog) el.proDialog.close();
  });

  el.btnStudioActivate.addEventListener('click', async () => {
    el.btnStudioActivate.disabled = true;
    el.studioKeyFeedback.className = 'feedback';
    el.studioKeyFeedback.textContent = 'Verifying license with Gumroad…';
    const res = await activateLicenseKey(el.studioKeyInput.value.trim());
    el.btnStudioActivate.disabled = false;
    if (res.valid) {
      isPro = true;
      currentLicense = res.license;
      el.studioKeyInput.value = '';
      el.studioKeyFeedback.className = 'feedback ok';
      el.studioKeyFeedback.textContent = 'Pro Lifetime unlocked!';
      applyProUI();
      showToast('TableSnap Local Pro unlocked!');
    } else {
      el.studioKeyFeedback.className = 'feedback err';
      el.studioKeyFeedback.textContent = res.error || 'Invalid license key.';
    }
  });

  el.btnStudioDeactivate.addEventListener('click', async () => {
    await deactivateLicense();
    isPro = false;
    currentLicense = null;
    el.optDedup.checked = false;
    el.optNumbers.checked = false;
    applyProUI();
    renderTable();
  });
}

async function init() {
  el.studioBuyLink.href = APP_CONFIG.gumroad.checkoutUrl;
  el.studioBuyLink.textContent = `Buy Lifetime Pro — ${APP_CONFIG.gumroad.priceDisplay}`;

  const status = await getLicenseStatus();
  isPro = Boolean(status.isPro);
  currentLicense = status.license;
  applyProUI();
  bindEvents();

  const params = new URLSearchParams(window.location.search);
  let id = params.get('id');
  if (!id) {
    const list = await listDatasetSummaries();
    id = list[0]?.id || null;
  }

  dataset = id ? await getDataset(id) : null;
  if (!dataset) {
    el.missingState.hidden = false;
    return;
  }

  el.titleInput.value = dataset.title || 'Extracted Table';
  document.title = `${el.titleInput.value} — TableSnap Local`;
  el.sourceLabel.textContent = dataset.sourceUrl ? `Source: ${dataset.sourceUrl}` : '100% local · Nothing uploaded';

  editableHeaders = (dataset.headers || []).slice();
  includedCols = editableHeaders.map(() => true);
  renderTable();
}

init();
