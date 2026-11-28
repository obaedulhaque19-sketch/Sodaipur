import type { Store, StorefrontConfig, StorefrontThemeStyle } from '../types';

export const ROOT_MARKETPLACE_DOMAIN = 'sodaipur.com';

const RESERVED_SUBDOMAINS = new Set([
  'www',
  'app',
  'api',
  'admin',
  'mail',
  'smtp',
  'imap',
  'pop',
  'ftp',
  'cdn',
  'static',
  'assets',
  'media',
  'dev',
  'staging',
]);

export interface StorefrontContextInfo {
  mode: 'marketplace' | 'subdomain';
  storeKey: string | null;
  isPreviewQuery: boolean;
}

/**
 * Sanitizes a user-entered subdomain string into a DNS-safe lowercase label.
 * Only allows a-z, 0-9, and hyphens (cannot start or end with a hyphen).
 */
export function sanitizeSubdomain(raw: string): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

/**
 * Detects synchronously from window.location whether the current request
 * is for the main Sodaipur marketplace or an isolated seller subdomain storefront.
 *
 * Supports:
 * 1. Production wildcard subdomains: `<seller>.sodaipur.com`
 * 2. Local subdomain testing: `<seller>.localhost`
 * 3. Staging / Render / Preview testing: `?storefront=<slug>`
 */
export function detectStorefrontContext(): StorefrontContextInfo {
  if (typeof window === 'undefined') {
    return { mode: 'marketplace', storeKey: null, isPreviewQuery: false };
  }

  const host = window.location.hostname.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  const previewParam = params.get('storefront')?.trim().toLowerCase();

  // 1. Production wildcard host: <seller>.sodaipur.com
  if (host.endsWith(`.${ROOT_MARKETPLACE_DOMAIN}`)) {
    const sub = host.slice(0, -(ROOT_MARKETPLACE_DOMAIN.length + 1));
    if (sub && !sub.includes('.') && !RESERVED_SUBDOMAINS.has(sub)) {
      return { mode: 'subdomain', storeKey: sub, isPreviewQuery: false };
    }
  }

  // 2. Local subdomain host: <seller>.localhost
  if (host.endsWith('.localhost')) {
    const sub = host.slice(0, -'.localhost'.length);
    if (sub && !sub.includes('.') && !RESERVED_SUBDOMAINS.has(sub)) {
      return { mode: 'subdomain', storeKey: sub, isPreviewQuery: false };
    }
  }

  // 3. Explicit preview query fallback for .onrender.com / .run.app / localhost
  if (previewParam && !RESERVED_SUBDOMAINS.has(previewParam)) {
    return { mode: 'subdomain', storeKey: previewParam, isPreviewQuery: true };
  }

  return { mode: 'marketplace', storeKey: null, isPreviewQuery: false };
}

/**
 * Returns the canonical subdomain label for a store.
 */
export function getStoreSubdomain(store: Pick<Store, 'subdomain' | 'storeSlug'>): string {
  const candidate = sanitizeSubdomain(store.subdomain || '');
  if (candidate && !RESERVED_SUBDOMAINS.has(candidate)) {
    return candidate;
  }
  const fallback = sanitizeSubdomain(store.storeSlug || '');
  return fallback || 'store';
}

/**
 * Checks whether a store has enabled its standalone website.
 * Existing/legacy stores default to enabled unless explicitly turned off.
 */
export function isStoreWebsiteEnabled(store?: Store | null): boolean {
  if (!store || store.status !== 'active') return false;
  if (store.enableSubdomain === false) return false;
  if (store.storefrontConfig && store.storefrontConfig.enabled === false) return false;
  return true;
}

/**
 * Returns the full public subdomain URL (`https://<slug>.sodaipur.com`).
 */
export function getStorefrontPublicUrl(store: Pick<Store, 'subdomain' | 'storeSlug'>): string {
  const sub = getStoreSubdomain(store);
  return `https://${sub}.${ROOT_MARKETPLACE_DOMAIN}`;
}

/**
 * Returns the preview URL on the current origin (`/?storefront=<slug>`).
 */
export function getStorefrontPreviewPath(store: Pick<Store, 'subdomain' | 'storeSlug'>): string {
  const sub = getStoreSubdomain(store);
  return `/?storefront=${encodeURIComponent(sub)}`;
}

/**
 * Resolves the right destination when clicking "Visit Store Website" from the marketplace:
 * - On live `sodaipur.com` / `www.sodaipur.com`: opens `https://<sub >.sodaipur.com`
 * - On preview/staging hosts (`.onrender.com`, `.run.app`, `localhost`): opens `/?storefront=<sub>` so it works immediately without DNS setup
 */
export function openStorefrontWebsite(
  store: Pick<Store, 'subdomain' | 'storeSlug'>,
  onNavigate?: (path: string) => void
): void {
  if (typeof window === 'undefined') return;
  const host = window.location.hostname.toLowerCase();
  const isLiveRootDomain =
    host === ROOT_MARKETPLACE_DOMAIN || host === `www.${ROOT_MARKETPLACE_DOMAIN}`;

  if (isLiveRootDomain) {
    window.open(getStorefrontPublicUrl(store), '_blank', 'noopener,noreferrer');
  } else if (onNavigate) {
    onNavigate(getStorefrontPreviewPath(store));
  } else {
    window.location.href = getStorefrontPreviewPath(store);
  }
}

/**
 * Builds clean internal navigation paths inside an isolated storefront
 * while preserving `?storefront=...` if running in preview mode.
 */
export function buildStorefrontInternalPath(
  targetPath: string,
  isPreviewQuery: boolean,
  storeKey: string | null
): string {
  const cleanPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
  if (!isPreviewQuery || !storeKey) return cleanPath;
  const separator = cleanPath.includes('?') ? '&' : '?';
  return `${cleanPath}${separator}storefront=${encodeURIComponent(storeKey)}`;
}

/**
 * Resolves a Store synchronously from a loaded stores list using subdomain, storeSlug, or oldSlugs.
 */
export function resolveStoreFromList(stores: Store[], hostKey: string | null): Store | null {
  if (!hostKey) return null;
  const normalized = hostKey.trim().toLowerCase();
  return (
    stores.find(s => sanitizeSubdomain(s.subdomain || '') === normalized) ||
    stores.find(s => s.storeSlug.toLowerCase() === normalized) ||
    stores.find(s => s.oldSlugs?.some(old => old.toLowerCase() === normalized)) ||
    null
  );
}

/**
 * Infers a smart default theme style for legacy/initial stores based on storeName or storeSlug.
 */
export function getEffectiveStorefrontConfig(store: Store): StorefrontConfig {
  const cfg = store.storefrontConfig;
  const lower = `${store.storeName} ${store.storeSlug}`.toLowerCase();

  let inferredTheme: StorefrontThemeStyle = 'general';
  if (/(fashion|cloth|apparel|saree|panjabi|boutique|garment|wear)/.test(lower)) {
    inferredTheme = 'fashion';
  } else if (/(food|agro|sodai|honey|ghee|oil|organic|grocery|spice|fresh|mart)/.test(lower)) {
    inferredTheme = 'food';
  } else if (/(leather|shoe|footwear|craft|bag|wallet|boot)/.test(lower)) {
    inferredTheme = 'footwear_leather';
  } else if (/(gadget|tech|electronic|mobile|watch|audio|computer)/.test(lower)) {
    inferredTheme = 'tech';
  }

  const defaultAccentByTheme: Record<StorefrontThemeStyle, string> = {
    fashion: '#18181b',
    food: '#15803d',
    footwear_leather: '#7c2d12',
    tech: '#0f172a',
    general: '#047857',
  };

  const themeStyle = cfg?.themeStyle || inferredTheme;

  return {
    enabled: isStoreWebsiteEnabled(store),
    themeStyle,
    primaryColor: cfg?.primaryColor || defaultAccentByTheme[themeStyle],
    faviconUrl: cfg?.faviconUrl || store.logoUrl,
    tagline: cfg?.tagline || '',
    announcementText: cfg?.announcementText || '',
    showPolicyBar: cfg?.showPolicyBar ?? true,
    returnPolicy:
      cfg?.returnPolicy ||
      '7 Days Easy Return & Exchange: Unopened or defective items can be returned or exchanged within 7 days of delivery.',
    shippingPolicy:
      cfg?.shippingPolicy ||
      'Fast Nationwide Delivery: 24–48 hours inside Dhaka (৳60) and 2–4 business days across Bangladesh (৳120). Cash on Delivery available.',
    privacyPolicy:
      cfg?.privacyPolicy ||
      'Customer Privacy Guaranteed: Your name, phone number, and delivery address are used strictly for order fulfillment and delivery updates.',
    aboutStore:
      cfg?.aboutStore ||
      `${store.storeName} delivers curated, authentic products directly to your doorstep with verified quality and dedicated customer care.`,
  };
}

export const STOREFRONT_THEME_OPTIONS: Array<{
  id: StorefrontThemeStyle;
  name: string;
  nameBn: string;
  inspiration: string;
  description: string;
  defaultColor: string;
}> = [
  {
    id: 'fashion',
    name: 'Apparel & Lookbook',
    nameBn: 'ফ্যাশন ও লাইফস্টাইল',
    inspiration: 'Fabrilife / Editorial Boutique',
    description: 'Clean lookbook hero, bold crisp typography & apparel-first grid',
    defaultColor: '#18181b',
  },
  {
    id: 'food',
    name: 'Organic Food & Grocery',
    nameBn: 'খাঁটি খাবার ও গ্রোসারি',
    inspiration: 'Ghorer Bazar / Pure Harvest',
    description: 'Warm trustworthy tones, purity badges & quick-buy cards',
    defaultColor: '#15803d',
  },
  {
    id: 'footwear_leather',
    name: 'Footwear & Leather Studio',
    nameBn: 'জুতা ও লেদার শো-রুম',
    inspiration: 'Apex / Heritage Craft',
    description: 'Sharp architectural frames, studio product contrast & craftsmanship badges',
    defaultColor: '#7c2d12',
  },
  {
    id: 'tech',
    name: 'Gadgets & Electronics',
    nameBn: 'গ্যাজেট ও ইলেকট্রনিক্স',
    inspiration: 'Modern Tech Flagship',
    description: 'Sleek dark-slate accents, warranty trust & clean spec cards',
    defaultColor: '#0f172a',
  },
  {
    id: 'general',
    name: 'Modern Universal Store',
    nameBn: 'আধুনিক জেনারেল স্টোর',
    inspiration: 'Clean Retail Brand',
    description: 'Balanced, fast-loading storefront tailored for any product catalog',
    defaultColor: '#047857',
  },
];

export const STOREFRONT_COLOR_PRESETS = [
  { label: 'Emerald', hex: '#047857' },
  { label: 'Harvest Green', hex: '#15803d' },
  { label: 'Charcoal Black', hex: '#18181b' },
  { label: 'Deep Slate', hex: '#0f172a' },
  { label: 'Leather Saddle', hex: '#7c2d12' },
  { label: 'Royal Blue', hex: '#1d4ed8' },
  { label: 'Crimson Rose', hex: '#be123c' },
];

/**
 * Updates browser tab title, meta description, and dynamic favicon when viewing an isolated storefront.
 */
export function applyStorefrontDocumentMeta(
  store: Store,
  productTitle?: string,
  productDescription?: string
): void {
  if (typeof document === 'undefined') return;
  const config = getEffectiveStorefrontConfig(store);

  document.title = productTitle
    ? `${productTitle} | ${store.storeName}`
    : config.tagline
      ? `${store.storeName} — ${config.tagline}`
      : `${store.storeName} | Official Online Store`;

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) {
    metaDesc.setAttribute(
      'content',
      (productDescription || config.aboutStore || `Shop authentic products directly from ${store.storeName}.`).slice(0, 160)
    );
  }

  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) {
    ogTitle.setAttribute('content', document.title);
  }

  const iconUrl = config.faviconUrl || store.logoUrl;
  if (iconUrl) {
    let link = document.querySelector("link[rel*='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = iconUrl;
  }
}
