/**
 * TableSnap Local — Central Configuration
 *
 * Create a $9 Lifetime product on Gumroad (enable License Key in Content tab)
 * and paste its productId below before submitting to Chrome Web Store.
 */

export const APP_CONFIG = Object.freeze({
  appName: 'TableSnap Local',
  version: '1.0.0',
  websiteUrl: 'https://khoaixinhgai.github.io/tablesnap-local/',
  privacyUrl: 'https://khoaixinhgai.github.io/tablesnap-local/privacy.html',
  supportEmail: 'tienthanh.phamm@gmail.com',

  gumroad: Object.freeze({
    verifyEndpoint: 'https://api.gumroad.com/v2/licenses/verify',
    // Paste your Gumroad Product ID after creating TableSnap Local Pro on Gumroad
    productId: 'REPLACE_WITH_TABLESNAP_GUMROAD_PRODUCT_ID',
    checkoutUrl: 'https://tienthanh55.gumroad.com/l/tablesnap-local-pro',
    priceDisplay: '$9 one-time',
    reverifyIntervalMs: 7 * 24 * 60 * 60 * 1000,
  }),

  limits: Object.freeze({
    freeMaxHistory: 3,
    proMaxHistory: 50,
    maxRowsPerTable: 5000,
  }),
});

export const PRO_FEATURES = Object.freeze({
  XLSX_EXPORT: 'xlsx_export',
  SMART_LIST_EXTRACT: 'smart_list_extract',
  DATA_CLEANING: 'data_cleaning',
  MULTI_PAGE_MERGE: 'multi_page_merge',
  JSON_SQL_EXPORT: 'json_sql_export',
});
