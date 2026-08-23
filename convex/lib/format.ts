import type { MediaTitle } from "./types.js";

export function preferredTitle(title: MediaTitle): string {
  return title.romaji ?? title.english ?? title.native ?? "Titre inconnu";
}

export function titleLine(title: MediaTitle): string {
  const main = preferredTitle(title);
  const extras = [title.english, title.native].filter(
    (value): value is string => Boolean(value) && value !== main,
  );
  return extras.length > 0 ? `${main} (${extras.join(" · ")})` : main;
}

export function scoreHint(format: string | null | undefined): string {
  switch (format) {
    case "POINT_10":
    case "POINT_10_DECIMAL":
      return "échelle AniList : 0–10";
    case "POINT_5":
      return "échelle AniList : 0–5 étoiles";
    case "POINT_3":
      return "échelle AniList : 0–3";
    case "POINT_100":
    default:
      return "échelle AniList : 0–100";
  }
}
