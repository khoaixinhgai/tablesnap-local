/**
 * TableSnap Local — Manifest V3 Service Worker (Stateless)
 */

import { openDatasetInStudio, scanActiveTab } from '../shared/scanner.js';

const MENU_EXTRACT = 'tablesnap-extract-page';

async function setupMenus() {
  try {
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({
      id: MENU_EXTRACT,
      title: 'Extract Tables with TableSnap Local',
      contexts: ['page', 'selection'],
    });
  } catch (err) {
    console.error('TableSnap menu error:', err);
  }
}

async function flashBadge(tabId, text, color) {
  try {
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setBadgeBackgroundColor({ tabId, color });
  } catch {
    // ignore
  }
}

async function quickExtractLargestTable(tab) {
  const scan = await scanActiveTab(tab);
  const tables = scan.items.filter((i) => i.kind === 'table');
  const candidate = (tables.length > 0 ? tables : scan.items).sort(
    (a, b) => b.rowCount * b.colCount - a.rowCount * a.colCount
  )[0];

  if (!candidate) {
    await flashBadge(tab.id, '0', '#64748b');
    return;
  }
  await flashBadge(tab.id, '', '#22c55e');
  await openDatasetInStudio(candidate, { pageTitle: scan.pageTitle, pageUrl: scan.pageUrl });
}

chrome.runtime.onInstalled.addListener(async () => {
  await setupMenus();
});

chrome.runtime.onStartup.addListener(async () => {
  await setupMenus();
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'extract-tables') return;
  try {
    let activeTab = tab;
    if (!activeTab) {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      activeTab = tabs[0];
    }
    if (activeTab) await quickExtractLargestTable(activeTab);
  } catch (err) {
    console.error('TableSnap shortcut error:', err);
    if (tab?.id) await flashBadge(tab.id, 'ERR', '#ef4444');
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_EXTRACT || !tab) return;
  try {
    await quickExtractLargestTable(tab);
  } catch (err) {
    console.error('TableSnap context menu error:', err);
    if (tab?.id) await flashBadge(tab.id, 'ERR', '#ef4444');
  }
});
