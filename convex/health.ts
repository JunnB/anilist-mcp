import { query } from "./_generated/server";
import { v } from "convex/values";

export const ping = query({
  args: {},
  returns: v.object({
    ok: v.boolean(),
    hasToken: v.boolean(),
    timezone: v.string(),
    mcp: v.string(),
  }),
  handler: async () => {
    return {
      ok: true,
      hasToken: Boolean(
        process.env.ANILIST_TOKEN?.trim() || process.env.ANILIST_ACCESS_TOKEN?.trim(),
      ),
      timezone: process.env.ANILIST_TIMEZONE?.trim() || "Europe/Paris",
      mcp: "/mcp",
    };
  },
});
