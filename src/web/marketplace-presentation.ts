export type MarketplaceTab = "discover" | "work" | "play" | "create" | "develop" | "categories" | "updates";

export type ProductAccess = "free" | "plus" | "premium";

export interface ProductRatingPresentation {
  score: number;
  reviewCount: number;
  distribution: Readonly<Record<1 | 2 | 3 | 4 | 5, number>>;
}

export interface EditorialPlacement {
  eyebrow: string;
  title: string;
  body: string;
  productID?: string;
  tone: "violet" | "teal" | "coral" | "graphite";
  actionLabel: string;
}

export interface MarketplaceUpdatePresentation {
  productID: string;
  version: string;
  releaseNote: string;
  publishedLabel: string;
}

export interface ReviewExcerptPresentation {
  title: string;
  body: string;
  author: string;
}
export interface ProductScreenshotPresentation {
  id: string;
  label: string;
}


export interface ProductPresentation {
  productID: string;
  categories: readonly string[];
  rating: ProductRatingPresentation;
  reviews: readonly ReviewExcerptPresentation[];
  screenshots: readonly ProductScreenshotPresentation[];
  access: ProductAccess;
  latestVersion: string;
}

export const MARKETPLACE_TABS: readonly MarketplaceTab[] = ["discover", "work", "play", "create", "develop", "categories", "updates"];

export const MARKETPLACE_CATEGORIES = ["all", "work", "play", "create", "develop"] as const;
export type MarketplaceCategory = (typeof MARKETPLACE_CATEGORIES)[number];
function screenshotSlots(prefix: string): readonly ProductScreenshotPresentation[] {
  return [1, 2, 3, 4].map((index) => ({
    id: `${prefix}-screenshot-${index}`,
    label: `Screenshot ${index}`,
  }));
}

export const FOCUS_PRODUCT_ID = "product.focus-field-guide";
export const WEATHER_PRODUCT_ID = "product.weather-window";
export const TIMER_PRODUCT_ID = "product.quiet-timer";
export const NOTES_PRODUCT_ID = "product.glance-notes";

export const COMPATIBILITY_LINE = "Works with NotchinTosh and Clippytosh preview hosts.";

const fallbackPresentation: ProductPresentation = {
  productID: "fallback",
  categories: ["work"],
  rating: {
    score: 4.5,
    reviewCount: 24,
    distribution: { 1: 1, 2: 2, 3: 4, 4: 7, 5: 10 },
  },
  reviews: [
    { title: "A thoughtful companion", body: "Clear metadata and a calm widget surface.", author: "Marketplace reader" },
    { title: "Easy to understand", body: "Focused on the work it helps with.", author: "Public catalog tester" },
  ],
  screenshots: screenshotSlots("fallback"),
  access: "free",
  latestVersion: "1.0.0",
};

export const PRODUCT_PRESENTATION: Readonly<Record<string, ProductPresentation>> = {
  [FOCUS_PRODUCT_ID]: {
    productID: FOCUS_PRODUCT_ID,
    categories: ["work", "create"],
    rating: {
      score: 4.8,
      reviewCount: 128,
      distribution: { 1: 2, 2: 4, 3: 9, 4: 30, 5: 83 },
    },
    reviews: [
      { title: "Quietly useful", body: "Keeps the next thing visible without another inbox.", author: "Marketplace reader" },
      { title: "The right amount of focus", body: "Makes empty days feel intentional.", author: "Public catalog tester" },
    ],
    screenshots: screenshotSlots("focus-field-guide"),
    access: "free",
    latestVersion: "1.2.0",
  },
  [WEATHER_PRODUCT_ID]: {
    productID: WEATHER_PRODUCT_ID,
    categories: ["play", "work"],
    rating: {
      score: 4.6,
      reviewCount: 94,
      distribution: { 1: 1, 2: 4, 3: 8, 4: 28, 5: 53 },
    },
    reviews: [
      { title: "A glance is enough", body: "Compact and readable between tasks.", author: "Marketplace reader" },
      { title: "Good fallback behavior", body: "Explains offline conditions without getting in the way.", author: "Public catalog tester" },
    ],
    screenshots: screenshotSlots("weather-window"),
    access: "free",
    latestVersion: "2.0.1",
  },
  [TIMER_PRODUCT_ID]: {
    productID: TIMER_PRODUCT_ID,
    categories: ["work", "play"],
    rating: {
      score: 4.7,
      reviewCount: 61,
      distribution: { 1: 1, 2: 2, 3: 4, 4: 14, 5: 40 },
    },
    reviews: [
      { title: "Calm and exact", body: "A countdown that stays out of the way.", author: "Marketplace reader" },
      { title: "Great for focused blocks", body: "The end cue is gentle but clear.", author: "Public catalog tester" },
    ],
    screenshots: screenshotSlots("quiet-timer"),
    access: "plus",
    latestVersion: "1.0.3",
  },
  [NOTES_PRODUCT_ID]: {
    productID: NOTES_PRODUCT_ID,
    categories: ["create", "develop"],
    rating: {
      score: 4.9,
      reviewCount: 37,
      distribution: { 1: 0, 2: 0, 3: 1, 4: 4, 5: 32 },
    },
    reviews: [
      { title: "One glance is enough", body: "Keeps the note I need in view.", author: "Marketplace reader" },
      { title: "Quick to capture", body: "Small enough to use between tasks.", author: "Public catalog tester" },
    ],
    screenshots: screenshotSlots("glance-notes"),
    access: "premium",
    latestVersion: "0.9.2",
  },
};

export const PRODUCT_LABELS: Readonly<Record<string, { name: string; icon: string }>> = {
  [FOCUS_PRODUCT_ID]: { name: "Focus Field Guide", icon: "focus" },
  [WEATHER_PRODUCT_ID]: { name: "Weather Window", icon: "weather" },
  [TIMER_PRODUCT_ID]: { name: "Quiet Timer", icon: "timer" },
  [NOTES_PRODUCT_ID]: { name: "Glance Notes", icon: "notes" },
};

export const EDITORIAL_PLACEMENTS: readonly EditorialPlacement[] = [
  {
    eyebrow: "Our favourites",
    title: "Make room for what matters.",
    body: "Keep one useful intention close.",
    productID: FOCUS_PRODUCT_ID,
    tone: "violet",
    actionLabel: "Explore Focus Field Guide",
  },
  {
    eyebrow: "Apps we love",
    title: "A small forecast for the launch bar.",
    body: "A little context for the day.",
    productID: WEATHER_PRODUCT_ID,
    tone: "teal",
    actionLabel: "View Weather Window",
  },
  {
    eyebrow: "Get started",
    title: "Find your fit.",
    body: "Browse by the moment you want to make lighter.",
    tone: "coral",
    actionLabel: "Browse categories",
  },
];

export const MARKETPLACE_UPDATES: readonly MarketplaceUpdatePresentation[] = [
  { productID: FOCUS_PRODUCT_ID, version: "1.2.0", releaseNote: "Clearer empty state.", publishedLabel: "Today" },
  { productID: TIMER_PRODUCT_ID, version: "1.0.3", releaseNote: "Softer end-of-block cue.", publishedLabel: "Today" },
  { productID: WEATHER_PRODUCT_ID, version: "2.0.1", releaseNote: "Better offline fallback.", publishedLabel: "Yesterday" },
  { productID: NOTES_PRODUCT_ID, version: "0.9.2", releaseNote: "Keeps the last note in view.", publishedLabel: "Yesterday" },
  { productID: FOCUS_PRODUCT_ID, version: "1.2.0", releaseNote: "Keeps the daily note visible.", publishedLabel: "2 days ago" },
  { productID: WEATHER_PRODUCT_ID, version: "2.0.1", releaseNote: "Refines compact temperature.", publishedLabel: "3 days ago" },
  { productID: TIMER_PRODUCT_ID, version: "1.0.2", releaseNote: "Fixes the pause label.", publishedLabel: "4 days ago" },
  { productID: FOCUS_PRODUCT_ID, version: "1.1.0", releaseNote: "Quieter loading state.", publishedLabel: "5 days ago" },
  { productID: WEATHER_PRODUCT_ID, version: "2.0.0", releaseNote: "Simpler forecast summary.", publishedLabel: "1 week ago" },
  { productID: NOTES_PRODUCT_ID, version: "0.9.1", releaseNote: "Clearer empty note.", publishedLabel: "9 days ago" },
  { productID: FOCUS_PRODUCT_ID, version: "1.0.2", releaseNote: "Improves compact layout.", publishedLabel: "2 weeks ago" },
  { productID: WEATHER_PRODUCT_ID, version: "1.9.4", releaseNote: "Clearer offline message.", publishedLabel: "3 weeks ago" },
];

export function parseMarketplaceTab(value: string | null | undefined): MarketplaceTab {
  return MARKETPLACE_TABS.includes(value as MarketplaceTab) ? (value as MarketplaceTab) : "discover";
}

export function parseMarketplaceCategory(value: string | null | undefined): MarketplaceCategory {
  return MARKETPLACE_CATEGORIES.includes(value as MarketplaceCategory) ? (value as MarketplaceCategory) : "all";
}

export function productPresentation(productID: string): ProductPresentation {
  return PRODUCT_PRESENTATION[productID] ?? { ...fallbackPresentation, productID };
}

export function productCategory(productID: string): string {
  return productPresentation(productID).categories[0] ?? "work";
}

export function productLabel(productID: string): { name: string; icon: string } {
  return PRODUCT_LABELS[productID] ?? { name: "Public app", icon: "app" };
}

export function tabLabel(tab: MarketplaceTab): string {
  return tab === "categories" ? "Categories" : tab.charAt(0).toUpperCase() + tab.slice(1);
}

export function categoryLabel(category: MarketplaceCategory): string {
  return category === "all" ? "All" : category.charAt(0).toUpperCase() + category.slice(1);
}
