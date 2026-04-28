export type PriceTier = 'LOW' | 'MID' | 'HIGH' | 'PREMIUM';

export type Platform = 'wayfair_uk' | 'amazon_uk' | 'fableroom';

export type StyleTag =
  | 'Contemporary'
  | 'Transitional'
  | 'Farmhouse/Rustic'
  | 'Industrial'
  | 'Mid-Century Modern'
  | 'Scandi/Minimalist'
  | 'Coastal/Hamptons'
  | 'Traditional/Classic'
  | 'Bohemian';

export interface Product {
  product_id: number;
  platform_id: number;
  category_id: number;
  name: string;
  brand_name: string;
  product_url: string;
  image_url_primary: string | null;
  product_id_external: string;
  created_at: string;
}

export interface ProductSnapshot {
  id: number;
  product_id_fk: number;
  scrape_run_id: number;
  rank_current: number | null;
  price_current: number | null;
  price_rrp: number | null;
  price_tier: PriceTier | null;
  review_count: number | null;
  review_rating: number | null;
  delivery_days_min: number | null;
  delivery_badge: string | null;
  style_tag: StyleTag | null;
  sponsored_flag: boolean;
  oos_flag: boolean;
  image_count: number | null;
  scrape_timestamp: string;
}

export interface RankDelta {
  product_id_fk: number;
  category_id: number;
  rank_current: number | null;
  rank_7d_ago: number | null;
  rank_delta_7d: number | null;
  price_current: number | null;
  price_tier: PriceTier | null;
  review_count: number | null;
  review_rating: number | null;
  delivery_days_min: number | null;
  delivery_badge: string | null;
  style_tag: StyleTag | null;
  sponsored_flag: boolean;
  oos_flag: boolean;
  image_count: number | null;
  scrape_timestamp: string;
  product_id: string;
  name: string;
  brand_name: string;
  product_url: string;
  image_url_primary: string | null;
  category_l1: string;
  category_l2: string;
  platform_name: Platform;
  review_velocity_30d: number | null;
}

export interface ReviewVelocity {
  product_id_fk: number;
  review_velocity_30d: number;
}

export interface WhiteSpaceCell {
  style_tag: StyleTag;
  price_tier: PriceTier;
  product_count: number;
  white_space_score: 'opportunity' | 'thin' | 'crowded';
  platform_name?: Platform;
  category_l2?: string;
}

export interface OOSEvent {
  oos_event_id: number;
  product_id_fk: number;
  detected_at: string;
  resolved_at: string | null;
  duration_hours: number | null;
  product_name: string;
  brand_name: string;
  platform_name: Platform;
  category_l2: string;
  price_current: number | null;
  rank_current: number | null;
}

export interface DecliningProduct {
  product_id: number;
  product_id_fk: number;
  name: string;
  brand_name: string;
  platform_name: Platform;
  category_l2: string;
  rank_current: number | null;
  rank_30d_avg: number | null;
  rank_delta_7d: number | null;
  review_velocity_30d: number | null;
  price_current: number | null;
  price_tier: PriceTier | null;
  image_url_primary: string | null;
}

export interface FilterParams {
  platform?: Platform;
  categoryL2?: string;
  priceTier?: PriceTier;
  styleTag?: StyleTag;
  dateFrom?: string;
  dateTo?: string;
  excludeSponsored?: boolean;
}

export interface LeaderboardResponse {
  data: RankDelta[];
  total: number;
  filters: FilterParams;
}

export interface WhiteSpaceResponse {
  data: WhiteSpaceCell[];
  filters: FilterParams;
}

export interface ProductDetailResponse {
  product: Product;
  latestSnapshot: ProductSnapshot | null;
  reviewVelocity: number | null;
  rank30dAvg: number | null;
}

export interface ProductHistoryPoint {
  scrape_timestamp: string;
  rank: number | null;
  price_current: number | null;
  price_rrp: number | null;
  review_count: number | null;
  review_rating: number | null;
}

export interface OOSAlertResponse {
  data: OOSEvent[];
  total: number;
}

export interface PlatformOption {
  platform_id: number;
  name: Platform;
  display_name: string;
}

export interface CategoryOption {
  category_id: number;
  category_l1: string;
  category_l2: string;
}

export interface HealthResponse {
  status: string;
  dbConnected: boolean;
  lastScrape: string | null;
  productCount: number;
}

export type SortField = 'rank_velocity' | 'rank' | 'reviews' | 'price';

export const PRICE_TIERS: PriceTier[] = ['LOW', 'MID', 'HIGH', 'PREMIUM'];

export const STYLE_TAGS: StyleTag[] = [
  'Contemporary',
  'Transitional',
  'Farmhouse/Rustic',
  'Industrial',
  'Mid-Century Modern',
  'Scandi/Minimalist',
  'Coastal/Hamptons',
  'Traditional/Classic',
  'Bohemian',
];

export const PLATFORMS: { value: Platform; label: string }[] = [
  { value: 'wayfair_uk', label: 'Wayfair UK' },
  { value: 'amazon_uk', label: 'Amazon UK' },
  { value: 'fableroom', label: 'Fableroom' },
];

export const PRICE_TIER_RANGES: Record<PriceTier, string> = {
  LOW: '<\u00a3100',
  MID: '\u00a3100-200',
  HIGH: '\u00a3200-300',
  PREMIUM: '>\u00a3300',
};

export type DeliveryBadge = 'Ready to Ship' | 'Pre-Order' | 'Standard';

export interface FableroomProduct {
  product_id_fk: number;
  name: string;
  brand_name: string;
  product_url: string;
  image_url_primary: string | null;
  price_current: number | null;
  price_tier: PriceTier | null;
  delivery_badge: DeliveryBadge | null;
  image_count: number | null;
  category_l2: string;
}

export interface FableroomResponse {
  data: FableroomProduct[];
  total: number;
  categories: string[];
}

export interface PivotRow {
  name: string;
  brand_name: string;
  platform_name: string;
  category_l1: string;
  category_l2: string;
  price_current: number | null;
  price_tier: PriceTier | null;
  review_count: number | null;
  review_rating: number | null;
  image_count: number | null;
  style_tag: StyleTag | null;
  delivery_badge: string | null;
  rank_current: number | null;
  sponsored_flag: boolean;
  oos_flag: boolean;
}

export interface PivotResponse {
  data: PivotRow[];
  total: number;
}

export interface SellerData {
  brand_name: string;
  platform_name: string;
  product_count: number;
  avg_price: number;
  min_price: number;
  max_price: number;
  avg_rating: number;
  total_reviews: number;
  avg_images: number;
}

export interface CategoryPriceComparison {
  category_l2: string;
  platform_name: string;
  product_count: number;
  avg_price: number;
  min_price: number;
  max_price: number;
}

export interface SellersResponse {
  sellers: SellerData[];
  priceComparison: CategoryPriceComparison[];
}

export interface ProductMatch {
  product_a_id: number;
  product_a_name: string;
  product_a_brand: string;
  product_a_image: string | null;
  product_a_url: string;
  platform_a: string;
  price_a: number | null;
  rating_a: number | null;
  reviews_a: number | null;
  images_a: number | null;
  product_b_id: number;
  product_b_name: string;
  product_b_brand: string;
  product_b_image: string | null;
  product_b_url: string;
  platform_b: string;
  price_b: number | null;
  rating_b: number | null;
  reviews_b: number | null;
  images_b: number | null;
  match_score: number;
  category: string;
}

export interface CompareResponse {
  data: ProductMatch[];
  categories: string[];
}

export interface ProductSearchResult {
  id: number;
  name: string;
  brand_name: string;
  platform_name: string;
  image_url_primary: string | null;
}

export interface CompareDetailProduct {
  id: number;
  name: string;
  brand_name: string;
  product_url: string;
  image_url_primary: string | null;
  platform_name: string;
  category_l2: string;
  price_current: number | null;
  price_tier: PriceTier | null;
  review_rating: number | null;
  review_count: number | null;
  image_count: number | null;
  delivery_badge: string | null;
  style_tag: StyleTag | null;
  rank_current: number | null;
  oos_flag: boolean;
  sponsored_flag: boolean;
}

export interface SyncStatusResponse {
  syncing: boolean;
}

export interface SyncTriggerResponse {
  status: string;
  message: string;
}
