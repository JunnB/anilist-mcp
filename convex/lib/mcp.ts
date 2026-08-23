import { titleLine } from "./format.js";
import { scoreHint } from "./format.js";
import type { ListEntry, MediaSummary } from "./types.js";

export const PROTOCOL_VERSIONS = [
  "2026-07-28",
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;

export const DEFAULT_PROTOCOL = "2025-03-26";

export type JsonRpcId = string | number | null;

export type JsonRpcRequest = {
  jsonrpc?: string;
  id?: JsonRpcId;
  method?: string;
  params?: unknown;
};

export type McpTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
};

export const TOOLS: McpTool[] = [
  {
    name: "chercher",
    description:
      "Recherche un anime sur AniList. Renvoie l'id AniList, les titres et le nombre d'épisodes.",
    inputSchema: {
      type: "object",
      properties: {
        titre: { type: "string", description: "Titre à chercher (romaji, anglais ou natif)." },
        limite: {
          type: "number",
          description: "Nombre max de résultats (1–25, défaut 8).",
        },
      },
      required: ["titre"],
      additionalProperties: false,
    },
  },
  {
    name: "ma_liste",
    description:
      "Ta collection AniList, filtrable par statut : CURRENT, PLANNING, COMPLETED, DROPPED, PAUSED, REPEATING.",
    inputSchema: {
      type: "object",
      properties: {
        statut: {
          type: "string",
          enum: ["CURRENT", "PLANNING", "COMPLETED", "DROPPED", "PAUSED", "REPEATING"],
          description: "Statut AniList. Omit pour tout récupérer.",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "progression",
    description:
      "Enregistre l'épisode que tu viens de voir (SaveMediaListEntry.progress). Identifie l'anime par media_id ou par titre.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "number", description: "Numéro d'épisode atteint." },
        media_id: { type: "number", description: "Id AniList du média." },
        titre: { type: "string", description: "Titre si tu n'as pas l'id." },
      },
      required: ["episode"],
      additionalProperties: false,
    },
  },
  {
    name: "noter",
    description:
      "Note un anime et/ou change son statut (SaveMediaListEntry score + status). La note suit l'échelle du compte (souvent 0–100).",
    inputSchema: {
      type: "object",
      properties: {
        note: { type: "number", description: "Score AniList (selon l'échelle du compte)." },
        statut: {
          type: "string",
          enum: ["CURRENT", "PLANNING", "COMPLETED", "DROPPED", "PAUSED", "REPEATING"],
          description: "Nouveau statut, optionnel.",
        },
        media_id: { type: "number", description: "Id AniList du média." },
        titre: { type: "string", description: "Titre si tu n'as pas l'id." },
      },
      required: ["note"],
      additionalProperties: false,
    },
  },
  {
    name: "en_cours_de_diffusion",
    description:
      "Ce qui sort cette semaine (lundi–dimanche) parmi tes séries CURRENT/REPEATING. Utilise le calendrier AniList (airingAt), pas une liste maison. Distingue l'épisode d'aujourd'hui, le rattrapage, et le reste de la semaine.",
    inputSchema: {
      type: "object",
      properties: {
        fuseau: {
          type: "string",
          description: "Fuseau IANA, défaut Europe/Paris ou ANILIST_TIMEZONE.",
        },
      },
      additionalProperties: false,
    },
  },
];

export function pickProtocol(requested: unknown): string {
  if (typeof requested === "string" && (PROTOCOL_VERSIONS as readonly string[]).includes(requested)) {
    return requested;
  }
  return DEFAULT_PROTOCOL;
}

export function isNotification(message: JsonRpcRequest): boolean {
  return message.id === undefined && typeof message.method === "string";
}

export function json(data: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, MCP-Protocol-Version, Mcp-Session-Id, Accept",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
      ...extra,
    },
  });
}

export function sse(data: unknown, extra: Record<string, string> = {}): Response {
  return new Response(`event: message\ndata: ${JSON.stringify(data)}\n\n`, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
      ...extra,
    },
  });
}

export function wantsSse(request: Request): boolean {
  const accept = request.headers.get("accept") ?? "";
  return accept.includes("text/event-stream") && !accept.includes("application/json");
}

export function encodeToolText(payload: unknown): { content: Array<{ type: "text"; text: string }> } {
  return {
    content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
  };
}

export function encodeToolError(message: string): {
  content: Array<{ type: "text"; text: string }>;
  isError: true;
} {
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

export function formatSearch(results: MediaSummary[]): unknown {
  return {
    total: results.length,
    resultats: results.map((media) => ({
      id: media.id,
      titre: titleLine(media.title),
      episodes: media.episodes,
      format: media.format,
      statut: media.status,
      annee: media.seasonYear,
      url: media.siteUrl,
    })),
  };
}

export function formatListe(data: {
  compte: string;
  scoreFormat: string | null;
  total: number;
  entrees: ListEntry[];
}): unknown {
  return {
    compte: data.compte,
    echelle: scoreHint(data.scoreFormat),
    total: data.total,
    entrees: data.entrees.map((entry) => ({
      media_id: entry.media.id,
      titre: titleLine(entry.media.title),
      statut: entry.status,
      progression: `${entry.progress}/${entry.media.episodes ?? "?"}`,
      note: entry.score,
      prochain: entry.media.nextAiringEpisode
        ? `ep ${entry.media.nextAiringEpisode.episode}`
        : null,
      url: entry.media.siteUrl,
    })),
  };
}

export function isAuthorized(request: Request): boolean {
  const secret = process.env.MCP_SECRET?.trim();
  if (!secret) return true;
  const header = request.headers.get("authorization") ?? "";
  return header === `Bearer ${secret}`;
}

export function sessionHeaders(request: Request, initialized = false): Record<string, string> {
  const existing = request.headers.get("mcp-session-id");
  const sessionId = existing && existing.length > 0 ? existing : crypto.randomUUID();
  const headers: Record<string, string> = {
    "Mcp-Session-Id": sessionId,
    "MCP-Protocol-Version": DEFAULT_PROTOCOL,
  };
  if (initialized) {
    headers["Mcp-Session-Id"] = sessionId;
  }
  return headers;
}
