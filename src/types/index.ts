export type OpenerSource = "user" | "ai";

export type OpenerType = {
  id: string;
  user_id: string;
  text: string;
  score: number;
  feedback: string;
  is_public: boolean;
  created_at: string;
  bookmark_count: number;
  earn_back_high_water?: number;
  source?: OpenerSource;
  has_screenshots?: boolean;
  normalized_text?: string;
};

export type Result = {
  score: number;
  verdict: string;
  feedback: string;
  ratingToken?: string;
  source?: OpenerSource;
  hasScreenshots?: boolean;
  canPublish?: boolean;
};

export type RatingMode = "basic" | "full";
export type DatingApp = "Tinder" | "Hinge" | "Bumble" | "OkCupid" | "Other";
export type AllowedImageMime = "image/jpeg" | "image/png" | "image/webp";

export type ScreenshotPayload = {
  data: string;
  mimeType: AllowedImageMime;
};

export type RateResponse = {
  score: number;
  verdict: string;
  feedback: string;
  ratingToken: string;
  source?: OpenerSource;
  hasScreenshots?: boolean;
  canPublish?: boolean;
};

export type ImprovedVariantItem = {
  text: string;
  score: number;
  feedback: string;
  ratingToken?: string;
};

export type ImproveResponse = {
  variants: string[];
  items?: ImprovedVariantItem[];
};

export type GenerateResponse = {
  variants: string[];
  items: ImprovedVariantItem[];
  invalidScreenshot?: boolean;
  feedback?: string;
};

export type SavedTab = "my" | "ai" | "bookmarked";
export type SavedSort = "newest" | "oldest" | "score_desc" | "score_asc";

export type SavedQueryParams = {
  tab: SavedTab;
  q: string;
  sort: SavedSort;
  page: number;
};

export type SavedPageData = {
  tab: SavedTab;
  q: string;
  sort: SavedSort;
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  myCount: number;
  aiCount: number;
  bookmarkedCount: number;
  items: OpenerType[];
  error?: string;
};

export type DeleteOpenerRequest = {
  id: string;
};
