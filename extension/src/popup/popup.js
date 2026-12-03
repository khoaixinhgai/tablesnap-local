/**
 * TableSnap Local — Popup Controller
 */

import { APP_CONFIG, PRO_FEATURES } from '../shared/config.js';
import { buildTsv } from '../shared/exporters.js';
import { activateLicenseKey, deactivateLicense, getLicenseStatus, hasFeatureAccess } from '../shared/license.js';
import { highlightDomElement, openDatasetInStudio, scanActiveTab } from '../shared/scanner.js';
import {
  clearAllDatasets,
  clearMergeQueue,
  deleteDataset,
  getMergeQueue,
  listDatasetSummaries,
  saveDataset,
} from '../shared/storage.js';

const el = {
  tierBtn: document.getElementById('tier-btn'),
  errorBanner: document.getElementById('error-banner'),
  toastBanner: document.getElementById('toast-banner'),
  btnRescan: document.getElementById('btn-rescan'),
  scanStatus: document.getElementById('scan-status'),
  detectedList: document.getElementById('detected-list'),
  mergeCard: document.getElementById('merge-card'),
  mergeSummary: document.getElementById('merge-summary'),
  btnOpenMerge: document.getElementById('btn-open-merge'),
  btnClearMerge: document.getElementById('btn-clear-merge'),
  historyQuota: document.getElementById('history-quota'),
  btnClearHistory: document.getElementById('btn-clear-history'),
  historyList: document.getElementById('history-list'),
  historyEmpty: document.getElementById('history-empty'),
  licenseDialog: document.getElementById('license-dialog'),
  btnCloseLicense: document.getElementById('btn-close-license'),
  proActiveView: document.getElementById('pro-active-view'),
  proUpgradeView: document.getElementById('pro-upgrade-view'),
  proEmail: document.getElementById('pro-email'),
  buyLink: document.getElementById('buy-link'),
  licenseInput: document.getElementById('license-input'),
  licenseFeedback: document.getElementById('license-feedback'),
  btnActivate: document.getElementById('btn-activate'),
  btnDeactivate: document.getElementById('btn-deactivate'),
  btnDone: document.getElementById('btn-done'),
};

let activeTab = null;
let isPro = false;

function showError(msg) {
  el.errorBanner.textContent = msg;
  el.errorBanner.hidden = !msg;
}

function showToast(msg) {
  el.toastBanner.textContent = msg;
  el.toastBanner.hidden = !msg;
  if (msg) setTimeout(() => (el.toastBanner.hidden = true), 2200);
}

function renderTier(status) {
  isPro = Boolean(status.isPro);
  if (isPro) {
    el.tierBtn.textContent = 'PRO Lifetime';
    el.tierBtn.classList.add('is-pro');
    el.proActiveView.hidden = false;
    el.proUpgradeView.hidden = true;
    el.proEmail.textContent = status.license?.email ? `Licensed to ${status.license.email}` : 'Verified Gumroad License';
  } else {
    el.tierBtn.textContent = 'Free · Upgrade';
    el.tierBtn.classList.remove('is-pro');
    el.proActiveView.hidden = true;
    el.proUpgradeView.hidden = false;
  }
}

async function renderMergeQueue() {
  const queue = await getMergeQueue();
  if (!queue || !queue.rows?.length) {
    el.mergeCard.hidden = true;
    return;
  }
  el.mergeCard.hidden = false;
  el.mergeSummary.textContent = `${queue.pagesMerged || 1} pages · ${queue.rows.length} rows × ${queue.headers.length} cols`;
}

async function renderHistory() {
  const items = await listDatasetSummaries();
  const max = isPro ? APP_CONFIG.limits.proMaxHistory : APP_CONFIG.limits.freeMaxHistory;
  el.historyQuota.textContent = `${items.length} / ${max}`;
  el.btnClearHistory.hidden = items.length === 0;
  el.historyEmpty.hidden = items.length > 0;
  el.historyList.replaceChildren();

  for (const item of items) {
    const li = document.createElement('li');
    li.className = 'hist-item';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hist-open';
    btn.addEventListener('click', async () => {
      await chrome.tabs.create({ url: chrome.runtime.getURL(`src/studio/studio.html?id=${encodeURIComponent(item.id)}`) });
      window.close();
    });

    const title = document.createElement('div');
    title.className = 'det-title';
    title.textContent = item.title;

    const meta = document.createElement('div');
    meta.className = 'det-meta';
    meta.textContent = `${item.rowCount} rows × ${item.colCount} cols`;

    btn.append(title, meta);

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'del-btn';
    del.textContent = '×';
    del.addEventListener('click', async () => {
      await deleteDataset(item.id);
      await renderHistory();
    });

    li.append(btn, del);
    el.historyList.appendChild(li);
  }
}

async function runScan() {
  showError('');
  el.scanStatus.hidden = false;
  el.scanStatus.textContent = 'Scanning active tab…';
  el.detectedList.replaceChildren();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTab = tab || null;
    const scan = await scanActiveTab(activeTab);

    if (!scan.items || scan.items.length === 0) {
      el.scanStatus.textContent = 'No HTML tables or structured lists found on this page.';
      return;
    }

    el.scanStatus.hidden = true;
    for (const item of scan.items) {
      const li = document.createElement('li');
      li.className = 'det-item';

      li.addEventListener('mouseenter', () => {
        if (activeTab?.id) highlightDomElement(activeTab.id, item.domId);
      });
      li.addEventListener('mouseleave', () => {
        if (activeTab?.id) highlightDomElement(activeTab.id, '');
      });

      const top = document.createElement('div');
      top.className = 'det-top';

      const title = document.createElement('span');
      title.className = 'det-title';
      title.textContent = item.title;

      const tag = document.createElement('span');
      tag.className = `tag ${item.kind === 'list' ? 'tag-list' : 'tag-table'}`;
      tag.textContent = item.kind === 'list' ? (isPro ? 'Smart List' : 'Smart List · PRO') : 'Table';
      top.append(title, tag);

      const meta = document.createElement('div');
      meta.className = 'det-meta';
      meta.textContent = `${item.rowCount} rows × ${item.colCount} columns`;

      const actions = document.createElement('div');
      actions.className = 'det-actions';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn-mini';
      copyBtn.textContent = 'Copy for Sheets';
      copyBtn.addEventListener('click', async () => {
        if (item.kind === 'list' && !hasFeatureAccess(PRO_FEATURES.SMART_LIST_EXTRACT, isPro)) {
          el.licenseDialog.showModal();
          return;
        }
        await navigator.clipboard.writeText(buildTsv(item.headers, item.rows));
        showToast(`Copied ${item.rowCount} rows! Paste directly into Excel or Google Sheets.`);
      });

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn-mini btn-primary';
      openBtn.textContent = 'Open in Studio';
      openBtn.addEventListener('click', async () => {
        if (item.kind === 'list' && !hasFeatureAccess(PRO_FEATURES.SMART_LIST_EXTRACT, isPro)) {
          el.licenseDialog.showModal();
          return;
        }
        if (activeTab?.id) await highlightDomElement(activeTab.id, '');
        await openDatasetInStudio(item, { pageTitle: scan.pageTitle, pageUrl: scan.pageUrl });
        window.close();
      });

      actions.append(openBtn, copyBtn);
      li.append(top, meta, actions);
      el.detectedList.appendChild(li);
    }
  } catch (err) {
    el.scanStatus.hidden = true;
    showError(err?.message || 'Could not scan this page.');
  }
}

async function init() {
  el.buyLink.href = APP_CONFIG.gumroad.checkoutUrl;
  el.buyLink.textContent = `Get Lifetime Pro — ${APP_CONFIG.gumroad.priceDisplay}`;

  const status = await getLicenseStatus();
  renderTier(status);
  await Promise.all([runScan(), renderHistory(), renderMergeQueue()]);

  el.btnRescan.addEventListener('click', runScan);
  el.btnClearHistory.addEventListener('click', async () => {
    await clearAllDatasets();
    await renderHistory();
  });

  el.btnClearMerge.addEventListener('click', async () => {
    await clearMergeQueue();
    await renderMergeQueue();
  });

  el.btnOpenMerge.addEventListener('click', async () => {
    const queue = await getMergeQueue();
    if (!queue) return;
    const id = `ds_merge_${Date.now()}`;
    await saveDataset(
      {
        id,
        createdAt: new Date().toISOString(),
        title: `${queue.title} (${queue.pagesMerged} pages)`,
        sourceUrl: 'Multi-Page Merge Queue',
        kind: 'merged',
        headers: queue.headers,
        rows: queue.rows,
      },
      isPro
    );
    await chrome.tabs.create({ url: chrome.runtime.getURL(`src/studio/studio.html?id=${encodeURIComponent(id)}`) });
    window.close();
  });

  el.tierBtn.addEventListener('click', () => {
    el.licenseFeedback.textContent = '';
    el.licenseDialog.showModal();
  });
  el.btnCloseLicense.addEventListener('click', () => el.licenseDialog.close());
  el.btnDone.addEventListener('click', () => el.licenseDialog.close());
  el.licenseDialog.addEventListener('click', (e) => {
    if (e.target === el.licenseDialog) el.licenseDialog.close();
  });

  el.btnActivate.addEventListener('click', async () => {
    el.btnActivate.disabled = true;
    el.licenseFeedback.className = 'feedback';
    el.licenseFeedback.textContent = 'Verifying license with Gumroad…';
    const res = await activateLicenseKey(el.licenseInput.value.trim());
    el.btnActivate.disabled = false;
    if (res.valid) {
      el.licenseInput.value = '';
      el.licenseFeedback.className = 'feedback ok';
      el.licenseFeedback.textContent = 'Pro Lifetime unlocked!';
      renderTier({ isPro: true, license: res.license });
      await Promise.all([runScan(), renderHistory()]);
    } else {
      el.licenseFeedback.className = 'feedback err';
      el.licenseFeedback.textContent = res.error || 'Invalid license key.';
    }
  });

  el.btnDeactivate.addEventListener('click', async () => {
    await deactivateLicense();
    renderTier({ isPro: false, license: null });
    await Promise.all([runScan(), renderHistory()]);
  });
}

init();
