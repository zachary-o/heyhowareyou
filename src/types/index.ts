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
};

export type Result = {
  score: number;
  verdict: string;
  feedback: string;
  ratingToken?: string;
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
};

export type ImproveResponse = {
  variants: string[];
};
