import {
  AnilistError,
  ConfigError,
  type GraphqlResponse,
  type ListEntry,
  type MediaListStatus,
  type MediaSummary,
  type Viewer,
} from "./types.js";

const ENDPOINT = "https://graphql.anilist.co";
const USER_AGENT = "anilist-mcp/1.0 (convex MCP)";

export function anilistToken(): string {
  const token =
    process.env.ANILIST_TOKEN?.trim() ||
    process.env.ANILIST_ACCESS_TOKEN?.trim() ||
    "";
  if (!token) {
    throw new ConfigError(
      [
        "ANILIST_TOKEN manquant sur le déploiement Convex.",
        "Crée un client sur https://anilist.co/settings/developer",
        "Redirect URL : https://anilist.co/api/v2/oauth/pin",
        "Ouvre https://anilist.co/api/v2/oauth/authorize?client_id=ID&response_type=token",
        "Puis : npx convex env set ANILIST_TOKEN 'eyJ...'",
      ].join(" "),
    );
  }
  return token;
}

export function timezone(): string {
  return process.env.ANILIST_TIMEZONE?.trim() || "Europe/Paris";
}

export async function graphql<T>(
  query: string,
  variables: Record<string, unknown> = {},
  token?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent": USER_AGENT,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers,
    body: JSON.stringify({ query, variables }),
  });

  if (response.status === 429) {
    throw new AnilistError(
      "Limite de débit AniList atteinte. Réessaie dans une minute.",
      429,
    );
  }

  const payload = (await response.json()) as GraphqlResponse<T>;
  if (payload.errors && payload.errors.length > 0) {
    const first = payload.errors[0];
    throw new AnilistError(first?.message ?? "Erreur GraphQL AniList", first?.status);
  }
  if (!response.ok) {
    throw new AnilistError(`AniList HTTP ${response.status}`, response.status);
  }
  if (payload.data === undefined) {
    throw new AnilistError("Réponse AniList vide");
  }
  return payload.data;
}

const MEDIA_FIELDS = `
  id
  title { romaji english native }
  episodes
  format
  status
  seasonYear
  siteUrl
`;

export async function searchAnime(
  titre: string,
  limite: number,
  token?: string,
): Promise<MediaSummary[]> {
  const data = await graphql<{
    Page: { media: Array<MediaSummary | null> };
  }>(
    `
      query ($search: String, $perPage: Int) {
        Page(page: 1, perPage: $perPage) {
          media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
            ${MEDIA_FIELDS}
          }
        }
      }
    `,
    { search: titre, perPage: limite },
    token,
  );
  return data.Page.media.filter((media): media is MediaSummary => media !== null);
}

export async function getViewer(token: string): Promise<Viewer> {
  const data = await graphql<{ Viewer: Viewer | null }>(
    `
      query {
        Viewer {
          id
          name
          mediaListOptions { scoreFormat }
        }
      }
    `,
    {},
    token,
  );
  if (!data.Viewer) {
    throw new AnilistError("Impossible de lire le compte AniList. Vérifie le jeton.");
  }
  return data.Viewer;
}

export async function getMediaList(
  token: string,
  userId: number,
  status?: MediaListStatus,
): Promise<ListEntry[]> {
  const data = await graphql<{
    MediaListCollection: {
      lists: Array<{
        isCustomList: boolean;
        entries: Array<ListEntry | null>;
      }>;
    } | null;
  }>(
    `
      query ($userId: Int!, $status: MediaListStatus) {
        MediaListCollection(userId: $userId, type: ANIME, status: $status) {
          lists {
            isCustomList
            entries {
              id
              status
              score
              progress
              updatedAt
              media {
                ${MEDIA_FIELDS}
                nextAiringEpisode { episode airingAt timeUntilAiring }
              }
            }
          }
        }
      }
    `,
    { userId, status: status ?? null },
    token,
  );

  const lists = data.MediaListCollection?.lists ?? [];
  const seen = new Set<number>();
  const entries: ListEntry[] = [];
  for (const list of lists) {
    for (const entry of list.entries) {
      if (!entry || seen.has(entry.id)) continue;
      seen.add(entry.id);
      entries.push(entry);
    }
  }
  return entries;
}

export async function saveListEntry(
  token: string,
  input: {
    mediaId: number;
    progress?: number;
    score?: number;
    status?: MediaListStatus;
  },
): Promise<{
  id: number;
  status: MediaListStatus;
  score: number;
  progress: number;
  media: MediaSummary;
}> {
  const data = await graphql<{
    SaveMediaListEntry: {
      id: number;
      status: MediaListStatus;
      score: number;
      progress: number;
      media: MediaSummary;
    } | null;
  }>(
    `
      mutation ($mediaId: Int, $progress: Int, $score: Float, $status: MediaListStatus) {
        SaveMediaListEntry(mediaId: $mediaId, progress: $progress, score: $score, status: $status) {
          id
          status
          score
          progress
          media { ${MEDIA_FIELDS} }
        }
      }
    `,
    {
      mediaId: input.mediaId,
      progress: input.progress ?? null,
      score: input.score ?? null,
      status: input.status ?? null,
    },
    token,
  );
  if (!data.SaveMediaListEntry) {
    throw new AnilistError("AniList n'a pas enregistré l'entrée.");
  }
  return data.SaveMediaListEntry;
}

export type WeeklyAiring = {
  mediaId: number;
  episode: number;
  airingAt: number;
  media: MediaSummary;
};

export async function getAiringBetween(
  fromSec: number,
  toSec: number,
  token?: string,
): Promise<WeeklyAiring[]> {
  const results: WeeklyAiring[] = [];
  let page = 1;
  let hasNext = true;
  while (hasNext) {
    const data = await graphql<{
      Page: {
        pageInfo: { hasNextPage: boolean };
        airingSchedules: Array<{
          mediaId: number;
          episode: number;
          airingAt: number;
          media: MediaSummary | null;
        } | null>;
      };
    }>(
      `
        query ($page: Int, $from: Int, $to: Int) {
          Page(page: $page, perPage: 50) {
            pageInfo { hasNextPage }
            airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
              mediaId
              episode
              airingAt
              media { ${MEDIA_FIELDS} }
            }
          }
        }
      `,
      { page, from: fromSec, to: toSec },
      token,
    );
    for (const row of data.Page.airingSchedules) {
      if (!row || !row.media) continue;
      results.push({
        mediaId: row.mediaId,
        episode: row.episode,
        airingAt: row.airingAt,
        media: row.media,
      });
    }
    hasNext = data.Page.pageInfo.hasNextPage;
    page += 1;
    if (page > 20) break;
  }
  return results;
}

export function pickMediaId(
  results: MediaSummary[],
  titre: string,
): { id: number } | { ambiguous: MediaSummary[] } {
  if (results.length === 0) {
    throw new AnilistError(`Aucun anime trouvé pour « ${titre} ».`);
  }
  const needle = normalize(titre);
  const exact = results.find((media) => {
    return [media.title.romaji, media.title.english, media.title.native]
      .filter((value): value is string => Boolean(value))
      .some((value) => normalize(value) === needle);
  });
  if (exact) return { id: exact.id };
  if (results.length === 1) {
    const only = results[0];
    if (!only) throw new AnilistError(`Aucun anime trouvé pour « ${titre} ».`);
    return { id: only.id };
  }
  return { ambiguous: results };
}

export async function resolveMediaId(
  token: string | undefined,
  mediaId: number | undefined,
  titre: string | undefined,
): Promise<number> {
  if (mediaId !== undefined) return mediaId;
  if (!titre) {
    throw new AnilistError("Fournis media_id (AniList) ou titre.");
  }
  const results = await searchAnime(titre, 8, token);
  const picked = pickMediaId(results, titre);
  if ("ambiguous" in picked) {
    const options = picked.ambiguous
      .map((media) => `#${media.id} ${media.title.romaji ?? media.title.english ?? "?"}`)
      .join(", ");
    throw new AnilistError(
      `Plusieurs titres correspondent à « ${titre} ». Relance avec media_id : ${options}`,
    );
  }
  return picked.id;
}

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
