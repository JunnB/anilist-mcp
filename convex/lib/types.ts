export const MEDIA_LIST_STATUSES = [
  "CURRENT",
  "PLANNING",
  "COMPLETED",
  "DROPPED",
  "PAUSED",
  "REPEATING",
] as const;

export type MediaListStatus = (typeof MEDIA_LIST_STATUSES)[number];

export type ScoreFormat =
  | "POINT_100"
  | "POINT_10_DECIMAL"
  | "POINT_10"
  | "POINT_5"
  | "POINT_3";

export type MediaTitle = {
  romaji: string | null;
  english: string | null;
  native: string | null;
};

export type MediaSummary = {
  id: number;
  title: MediaTitle;
  episodes: number | null;
  format: string | null;
  status: string | null;
  seasonYear: number | null;
  siteUrl: string | null;
};

export type AiringSchedule = {
  episode: number;
  airingAt: number;
  timeUntilAiring: number;
};

export type Viewer = {
  id: number;
  name: string;
  mediaListOptions: {
    scoreFormat: ScoreFormat | null;
  } | null;
};

export type ListEntry = {
  id: number;
  status: MediaListStatus;
  score: number;
  progress: number;
  updatedAt: number;
  media: MediaSummary & {
    nextAiringEpisode: AiringSchedule | null;
  };
};

export type GraphqlError = {
  message: string;
  status?: number;
};

export type GraphqlResponse<T> = {
  data?: T;
  errors?: GraphqlError[];
};

export class AnilistError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "AnilistError";
    this.status = status;
  }
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}
