/**
 * TableSnap Local — Local-Only Storage Layer
 */

import { APP_CONFIG } from './config.js';

const KEYS = Object.freeze({
  HISTORY_INDEX: 'tablesnap_history_index',
  DATASET_PREFIX: 'tablesnap_dataset_',
  MERGE_QUEUE: 'tablesnap_merge_queue',
  LICENSE: 'tablesnap_license',
  SETTINGS: 'tablesnap_settings',
});

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'dark',
});

export async function getSettings() {
  const res = await chrome.storage.local.get(KEYS.SETTINGS);
  return { ...DEFAULT_SETTINGS, ...(res[KEYS.SETTINGS] || {}) };
}

export async function updateSettings(patch) {
  const next = { ...(await getSettings()), ...patch };
  await chrome.storage.local.set({ [KEYS.SETTINGS]: next });
  return next;
}

export async function saveDataset(dataset, isPro = false) {
  const maxItems = isPro ? APP_CONFIG.limits.proMaxHistory : APP_CONFIG.limits.freeMaxHistory;
  const { [KEYS.HISTORY_INDEX]: index = [] } = await chrome.storage.local.get(KEYS.HISTORY_INDEX);

  const summary = {
    id: dataset.id,
    title: dataset.title,
    sourceUrl: dataset.sourceUrl || '',
    kind: dataset.kind || 'table',
    rowCount: dataset.rows?.length || 0,
    colCount: dataset.headers?.length || 0,
    createdAt: dataset.createdAt,
  };

  const nextIndex = [summary, ...index.filter((item) => item.id !== dataset.id)];
  const overflow = nextIndex.slice(maxItems);
  const trimmed = nextIndex.slice(0, maxItems);

  await chrome.storage.local.set({
    [`${KEYS.DATASET_PREFIX}${dataset.id}`]: dataset,
    [KEYS.HISTORY_INDEX]: trimmed,
  });

  if (overflow.length > 0) {
    await chrome.storage.local.remove(overflow.map((i) => `${KEYS.DATASET_PREFIX}${i.id}`));
  }

  return summary;
}

export async function getDataset(id) {
  if (!id) return null;
  const key = `${KEYS.DATASET_PREFIX}${id}`;
  const res = await chrome.storage.local.get(key);
  return res[key] || null;
}

export async function listDatasetSummaries() {
  const res = await chrome.storage.local.get(KEYS.HISTORY_INDEX);
  return Array.isArray(res[KEYS.HISTORY_INDEX]) ? res[KEYS.HISTORY_INDEX] : [];
}

export async function deleteDataset(id) {
  const index = await listDatasetSummaries();
  await chrome.storage.local.set({
    [KEYS.HISTORY_INDEX]: index.filter((item) => item.id !== id),
  });
  await chrome.storage.local.remove(`${KEYS.DATASET_PREFIX}${id}`);
}

export async function clearAllDatasets() {
  const index = await listDatasetSummaries();
  const keys = index.map((i) => `${KEYS.DATASET_PREFIX}${i.id}`);
  keys.push(KEYS.HISTORY_INDEX);
  await chrome.storage.local.remove(keys);
}

/**
 * Multi-page merge queue (Pro): append rows from Page 1, Page 2, Page 3...
 */
export async function getMergeQueue() {
  const res = await chrome.storage.local.get(KEYS.MERGE_QUEUE);
  return res[KEYS.MERGE_QUEUE] || null;
}

export async function appendToMergeQueue(headers, rows, title) {
  const existing = await getMergeQueue();
  if (!existing) {
    const queue = {
      title: title || 'Merged Multi-Page Dataset',
      headers: headers.slice(),
      rows: rows.slice(),
      pagesMerged: 1,
      updatedAt: new Date().toISOString(),
    };
    await chrome.storage.local.set({ [KEYS.MERGE_QUEUE]: queue });
    return queue;
  }

  // Align incoming rows to existing column count
  const colLen = Math.max(existing.headers.length, headers.length);
  const nextHeaders = existing.headers.slice();
  for (let i = nextHeaders.length; i < colLen; i++) {
    nextHeaders.push(headers[i] || `Column ${i + 1}`);
  }
  const normalizedRows = rows.map((r) => {
    const out = r.slice(0, colLen);
    while (out.length < colLen) out.push('');
    return out;
  });

  const queue = {
    ...existing,
    headers: nextHeaders,
    rows: existing.rows.concat(normalizedRows).slice(0, 20000),
    pagesMerged: (existing.pagesMerged || 1) + 1,
    updatedAt: new Date().toISOString(),
  };
  await chrome.storage.local.set({ [KEYS.MERGE_QUEUE]: queue });
  return queue;
}

export async function clearMergeQueue() {
  await chrome.storage.local.remove(KEYS.MERGE_QUEUE);
}

export async function getStoredLicense() {
  const res = await chrome.storage.local.get(KEYS.LICENSE);
  return res[KEYS.LICENSE] || null;
}

export async function saveStoredLicense(record) {
  await chrome.storage.local.set({ [KEYS.LICENSE]: record });
}

export async function clearStoredLicense() {
  await chrome.storage.local.remove(KEYS.LICENSE);
}
