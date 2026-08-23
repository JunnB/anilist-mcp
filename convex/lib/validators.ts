import { v } from "convex/values";
import { MEDIA_LIST_STATUSES } from "./types.js";

export const statusValidator = v.union(
  v.literal("CURRENT"),
  v.literal("PLANNING"),
  v.literal("COMPLETED"),
  v.literal("DROPPED"),
  v.literal("PAUSED"),
  v.literal("REPEATING"),
);

export const mediaTitleValidator = v.object({
  romaji: v.union(v.string(), v.null()),
  english: v.union(v.string(), v.null()),
  native: v.union(v.string(), v.null()),
});

export const mediaSummaryValidator = v.object({
  id: v.number(),
  title: mediaTitleValidator,
  episodes: v.union(v.number(), v.null()),
  format: v.union(v.string(), v.null()),
  status: v.union(v.string(), v.null()),
  seasonYear: v.union(v.number(), v.null()),
  siteUrl: v.union(v.string(), v.null()),
});

export const listEntryValidator = v.object({
  id: v.number(),
  status: statusValidator,
  score: v.number(),
  progress: v.number(),
  updatedAt: v.number(),
  media: v.object({
    id: v.number(),
    title: mediaTitleValidator,
    episodes: v.union(v.number(), v.null()),
    format: v.union(v.string(), v.null()),
    status: v.union(v.string(), v.null()),
    seasonYear: v.union(v.number(), v.null()),
    siteUrl: v.union(v.string(), v.null()),
    nextAiringEpisode: v.union(
      v.object({
        episode: v.number(),
        airingAt: v.number(),
        timeUntilAiring: v.number(),
      }),
      v.null(),
    ),
  }),
});

export const savedEntryValidator = v.object({
  id: v.number(),
  status: statusValidator,
  score: v.number(),
  progress: v.number(),
  media: mediaSummaryValidator,
});

export const airingSlotValidator = v.object({
  mediaId: v.number(),
  titre: v.string(),
  episode: v.number(),
  episodes: v.union(v.number(), v.null()),
  airingAt: v.number(),
  quand: v.string(),
  progress: v.number(),
  dejaVu: v.boolean(),
  sorti: v.boolean(),
  siteUrl: v.union(v.string(), v.null()),
});

export const weeklyResultValidator = v.object({
  compte: v.string(),
  fuseau: v.string(),
  semaine: v.string(),
  aujourdhui: v.string(),
  resume: v.string(),
  ce_soir: v.array(airingSlotValidator),
  a_rattraper: v.array(airingSlotValidator),
  reste_de_la_semaine: v.array(airingSlotValidator),
});

export { MEDIA_LIST_STATUSES };
