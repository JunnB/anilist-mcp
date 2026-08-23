import { action } from "./_generated/server";
import { v } from "convex/values";
import {
  anilistToken,
  getAiringBetween,
  getMediaList,
  getViewer,
  resolveMediaId,
  saveListEntry,
  searchAnime,
  timezone,
} from "./lib/anilistClient.js";
import { titleLine } from "./lib/format.js";
import { formatAiringAt, getWeekWindow, isSameCalendarDay } from "./lib/week.js";
import {
  listEntryValidator,
  mediaSummaryValidator,
  savedEntryValidator,
  statusValidator,
  weeklyResultValidator,
} from "./lib/validators.js";
import type { MediaListStatus } from "./lib/types.js";

export const chercher = action({
  args: {
    titre: v.string(),
    limite: v.optional(v.number()),
  },
  returns: v.array(mediaSummaryValidator),
  handler: async (_ctx, args) => {
    const limite = Math.min(Math.max(args.limite ?? 8, 1), 25);
    const token =
      process.env.ANILIST_TOKEN?.trim() ||
      process.env.ANILIST_ACCESS_TOKEN?.trim() ||
      undefined;
    return await searchAnime(args.titre, limite, token);
  },
});

export const maListe = action({
  args: {
    statut: v.optional(statusValidator),
  },
  returns: v.object({
    compte: v.string(),
    scoreFormat: v.union(v.string(), v.null()),
    total: v.number(),
    entrees: v.array(listEntryValidator),
  }),
  handler: async (_ctx, args) => {
    const token = anilistToken();
    const viewer = await getViewer(token);
    const entrees = await getMediaList(token, viewer.id, args.statut);
    entrees.sort((a, b) => b.updatedAt - a.updatedAt);
    return {
      compte: viewer.name,
      scoreFormat: viewer.mediaListOptions?.scoreFormat ?? null,
      total: entrees.length,
      entrees,
    };
  },
});

export const progression = action({
  args: {
    episode: v.number(),
    media_id: v.optional(v.number()),
    titre: v.optional(v.string()),
  },
  returns: savedEntryValidator,
  handler: async (_ctx, args) => {
    const token = anilistToken();
    const mediaId = await resolveMediaId(token, args.media_id, args.titre);
    return await saveListEntry(token, {
      mediaId,
      progress: Math.max(0, Math.floor(args.episode)),
    });
  },
});

export const noter = action({
  args: {
    note: v.number(),
    statut: v.optional(statusValidator),
    media_id: v.optional(v.number()),
    titre: v.optional(v.string()),
  },
  returns: savedEntryValidator,
  handler: async (_ctx, args) => {
    const token = anilistToken();
    const mediaId = await resolveMediaId(token, args.media_id, args.titre);
    return await saveListEntry(token, {
      mediaId,
      score: args.note,
      status: args.statut,
    });
  },
});

export const enCoursDeDiffusion = action({
  args: {
    fuseau: v.optional(v.string()),
  },
  returns: weeklyResultValidator,
  handler: async (_ctx, args) => {
    const token = anilistToken();
    const zone = args.fuseau?.trim() || timezone();
    const viewer = await getViewer(token);
    const watching = await getMediaList(token, viewer.id, "CURRENT" as MediaListStatus);
    const repeating = await getMediaList(token, viewer.id, "REPEATING" as MediaListStatus);
    const followed = [...watching, ...repeating];
    const progressByMedia = new Map<number, number>();
    for (const entry of followed) {
      progressByMedia.set(entry.media.id, entry.progress);
    }

    const window = getWeekWindow(Date.now(), zone);
    const schedule = await getAiringBetween(window.weekStartSec, window.weekEndSec, token);

    const ce_soir = [];
    const a_rattraper = [];
    const reste_de_la_semaine = [];

    for (const row of schedule) {
      const progress = progressByMedia.get(row.mediaId);
      if (progress === undefined) continue;
      const slot = {
        mediaId: row.mediaId,
        titre: titleLine(row.media.title),
        episode: row.episode,
        episodes: row.media.episodes,
        airingAt: row.airingAt,
        quand: formatAiringAt(row.airingAt, zone),
        progress,
        dejaVu: progress >= row.episode,
        sorti: row.airingAt <= window.nowSec,
        siteUrl: row.media.siteUrl,
      };
      const today = isSameCalendarDay(row.airingAt, window);
      if (today) {
        ce_soir.push(slot);
      } else if (slot.sorti && !slot.dejaVu) {
        a_rattraper.push(slot);
      } else if (!slot.sorti) {
        reste_de_la_semaine.push(slot);
      }
    }

    const unseenToday = ce_soir.filter((slot) => slot.sorti && !slot.dejaVu).length;
    const laterToday = ce_soir.filter((slot) => !slot.sorti).length;
    const resumeParts = [
      unseenToday > 0
        ? `${unseenToday} épisode${unseenToday > 1 ? "s" : ""} sorti${unseenToday > 1 ? "s" : ""} aujourd'hui à voir`
        : null,
      laterToday > 0
        ? `${laterToday} encore à l'antenne aujourd'hui`
        : null,
      a_rattraper.length > 0
        ? `${a_rattraper.length} à rattraper cette semaine`
        : null,
      reste_de_la_semaine.length > 0
        ? `${reste_de_la_semaine.length} à venir d'ici dimanche`
        : null,
    ].filter((part): part is string => part !== null);

    return {
      compte: viewer.name,
      fuseau: zone,
      semaine: window.weekLabel,
      aujourdhui: window.todayLabel,
      resume:
        resumeParts.length > 0
          ? resumeParts.join(" · ")
          : `Rien ne sort cette semaine parmi tes ${followed.length} séries en cours.`,
      ce_soir,
      a_rattraper,
      reste_de_la_semaine,
    };
  },
});
