/**
 * TableSnap Local — Gumroad API v2 License Verification
 */

import { APP_CONFIG, PRO_FEATURES } from './config.js';
import { clearStoredLicense, getStoredLicense, saveStoredLicense } from './storage.js';

export function normalizeLicenseKey(raw) {
  return String(raw || '').trim().toUpperCase();
}

export async function verifyGumroadLicense(rawKey, opts = {}) {
  const {
    incrementUses = true,
    fetchImpl = globalThis.fetch,
    config = APP_CONFIG,
  } = opts;

  const licenseKey = normalizeLicenseKey(rawKey);
  if (!licenseKey || licenseKey.length < 8) {
    return { valid: false, error: 'Please enter a valid Gumroad license key.' };
  }

  const productId = config.gumroad.productId;
  if (!productId || productId.startsWith('REPLACE_WITH_')) {
    return {
      valid: false,
      error: 'Gumroad Product ID is not configured yet in src/shared/config.js.',
    };
  }

  try {
    const body = new URLSearchParams({
      product_id: productId,
      license_key: licenseKey,
      increment_uses_count: incrementUses ? 'true' : 'false',
    });

    const response = await fetchImpl(config.gumroad.verifyEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: body.toString(),
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok || !payload?.success) {
      return {
        valid: false,
        error: payload?.message || `License verification failed (HTTP ${response.status}).`,
      };
    }

    const purchase = payload.purchase || {};
    if (purchase.refunded) {
      return { valid: false, error: 'This license key was refunded and is no longer active.' };
    }
    if (purchase.chargebacked) {
      return { valid: false, error: 'This license key was disputed and has been revoked.' };
    }

    return {
      valid: true,
      license: {
        key: licenseKey,
        tier: 'pro',
        email: purchase.email || '',
        productName: purchase.product_name || `${config.appName} Pro`,
        uses: payload.uses ?? 1,
        purchasedAt: purchase.created_at || new Date().toISOString(),
        verifiedAt: Date.now(),
      },
    };
  } catch (err) {
    return {
      valid: false,
      networkError: true,
      error: `Could not reach Gumroad (${err?.message || 'network error'}). Check your internet connection.`,
    };
  }
}

export async function activateLicenseKey(rawKey) {
  const res = await verifyGumroadLicense(rawKey, { incrementUses: true });
  if (res.valid) {
    await saveStoredLicense(res.license);
  }
  return res;
}

export async function deactivateLicense() {
  await clearStoredLicense();
}

export async function getLicenseStatus(opts = {}) {
  const { allowBackgroundReverify = true } = opts;
  const stored = await getStoredLicense();
  if (!stored || stored.tier !== 'pro' || !stored.key) {
    return { isPro: false, license: null };
  }

  const ageMs = Date.now() - (stored.verifiedAt || 0);
  if (
    allowBackgroundReverify &&
    ageMs > APP_CONFIG.gumroad.reverifyIntervalMs &&
    !APP_CONFIG.gumroad.productId.startsWith('REPLACE_WITH_')
  ) {
    const check = await verifyGumroadLicense(stored.key, { incrementUses: false });
    if (check.valid) {
      await saveStoredLicense(check.license);
      return { isPro: true, license: check.license };
    }
    if (!check.networkError) {
      await clearStoredLicense();
      return { isPro: false, license: null };
    }
  }

  return { isPro: true, license: stored };
}

export function hasFeatureAccess(feature, isPro) {
  if (isPro) return true;
  return !Object.values(PRO_FEATURES).includes(feature);
}
