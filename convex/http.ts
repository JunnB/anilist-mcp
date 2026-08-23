import { httpRouter } from "convex/server";
import { api } from "./_generated/api";
import { httpAction, type ActionCtx } from "./_generated/server";
import {
  DEFAULT_PROTOCOL,
  encodeToolError,
  encodeToolText,
  formatListe,
  formatSearch,
  isAuthorized,
  isNotification,
  json,
  pickProtocol,
  sessionHeaders,
  sse,
  TOOLS,
  wantsSse,
  type JsonRpcRequest,
} from "./lib/mcp.js";

const http = httpRouter();

const cors = httpAction(async () => {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, MCP-Protocol-Version, Mcp-Session-Id, Accept",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Max-Age": "86400",
    },
  });
});

http.route({ path: "/mcp", method: "OPTIONS", handler: cors });
http.route({ path: "/", method: "OPTIONS", handler: cors });

http.route({
  path: "/",
  method: "GET",
  handler: httpAction(async () => {
    const hasToken = Boolean(
      process.env.ANILIST_TOKEN?.trim() || process.env.ANILIST_ACCESS_TOKEN?.trim(),
    );
    const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AniList MCP</title>
  <style>
    :root { color-scheme: dark; }
    body { font-family: ui-sans-serif, system-ui, sans-serif; margin: 0; background: #0c0d10; color: #ece7dc; }
    main { max-width: 42rem; margin: 0 auto; padding: 3rem 1.25rem; }
    h1 { font-size: 1.6rem; letter-spacing: -0.03em; }
    p, li { line-height: 1.55; color: #c8c2b4; }
    code { background: #1a1c22; padding: 0.1rem 0.35rem; border-radius: 4px; color: #f4d58d; }
    .ok { color: #8fd19e; } .ko { color: #f0a3a3; }
    ul { padding-left: 1.2rem; }
  </style>
</head>
<body>
  <main>
    <h1>AniList MCP</h1>
    <p>Le serveur MCP est servi par Convex à <code>/mcp</code> (Streamable HTTP).</p>
    <p>Jeton AniList : <strong class="${hasToken ? "ok" : "ko"}">${hasToken ? "présent" : "absent — npx convex env set ANILIST_TOKEN"}</strong></p>
    <p>Cinq outils :</p>
    <ul>
      <li><code>chercher</code> — id AniList + nombre d'épisodes</li>
      <li><code>ma_liste</code> — collection filtrable par statut</li>
      <li><code>progression</code> — épisode venant d'être vu</li>
      <li><code>noter</code> — score et statut</li>
      <li><code>en_cours_de_diffusion</code> — sorties de la semaine parmi tes suivis</li>
    </ul>
  </main>
</body>
</html>`;
    return new Response(html, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }),
});

http.route({
  path: "/mcp",
  method: "GET",
  handler: httpAction(async () => {
    return json({
      name: "anilist",
      version: "1.0.0",
      transport: "streamable-http",
      protocol: DEFAULT_PROTOCOL,
      tools: TOOLS.map((tool) => tool.name),
    });
  }),
});

http.route({
  path: "/mcp",
  method: "DELETE",
  handler: httpAction(async () => {
    return new Response(null, { status: 204 });
  }),
});

http.route({
  path: "/mcp",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    if (!isAuthorized(request)) {
      return json(
        { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized" } },
        401,
        { "WWW-Authenticate": 'Bearer realm="anilist-mcp"' },
      );
    }

    let message: JsonRpcRequest;
    try {
      message = (await request.json()) as JsonRpcRequest;
    } catch {
      return json({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      });
    }

    if (isNotification(message)) {
      return new Response(null, { status: 202 });
    }

    const id = message.id ?? null;
    const extra = sessionHeaders(request, message.method === "initialize");
    extra["MCP-Protocol-Version"] =
      typeof request.headers.get("mcp-protocol-version") === "string" &&
      request.headers.get("mcp-protocol-version")
        ? (request.headers.get("mcp-protocol-version") as string)
        : DEFAULT_PROTOCOL;

    const respond = (payload: unknown) =>
      wantsSse(request) ? sse(payload, extra) : json(payload, 200, extra);

    try {
      switch (message.method) {
        case "initialize": {
          const params = (message.params ?? {}) as { protocolVersion?: string };
          const protocol = pickProtocol(params.protocolVersion);
          extra["MCP-Protocol-Version"] = protocol;
          return respond({
            jsonrpc: "2.0",
            id,
            result: {
              protocolVersion: protocol,
              capabilities: { tools: { listChanged: false } },
              serverInfo: { name: "anilist", version: "1.0.0" },
              instructions:
                "MCP AniList personnel. Grant implicite : ANILIST_TOKEN sur Convex (1 an). Prefère media_id après une recherche. en_cours_de_diffusion répond « quoi regarder ce soir » via le calendrier AniList.",
            },
          });
        }
        case "ping":
        case "notifications/initialized":
          return respond({ jsonrpc: "2.0", id, result: {} });
        case "tools/list":
          return respond({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
        case "resources/list":
          return respond({ jsonrpc: "2.0", id, result: { resources: [] } });
        case "prompts/list":
          return respond({ jsonrpc: "2.0", id, result: { prompts: [] } });
        case "tools/call": {
          const params = (message.params ?? {}) as {
            name?: string;
            arguments?: Record<string, unknown>;
          };
          const result = await dispatchTool(ctx, params.name ?? "", params.arguments ?? {});
          return respond({ jsonrpc: "2.0", id, result });
        }
        default:
          return respond({
            jsonrpc: "2.0",
            id,
            error: { code: -32601, message: `Method not found: ${message.method ?? "?"}` },
          });
      }
    } catch (error) {
      const text = error instanceof Error ? error.message : "Erreur MCP";
      return respond({
        jsonrpc: "2.0",
        id,
        result: encodeToolError(text),
      });
    }
  }),
});

async function dispatchTool(
  ctx: ActionCtx,
  name: string,
  args: Record<string, unknown>,
): Promise<ReturnType<typeof encodeToolText> | ReturnType<typeof encodeToolError>> {
  try {
    switch (name) {
      case "chercher": {
        const titre = asString(args.titre);
        if (!titre) return encodeToolError("Argument requis : titre");
        const limite = asNumber(args.limite);
        const results = await ctx.runAction(
          api.anilist.chercher,
          compact({ titre, limite }),
        );
        return encodeToolText(formatSearch(results));
      }
      case "ma_liste": {
        const data = await ctx.runAction(
          api.anilist.maListe,
          compact({ statut: asStatus(args.statut) }),
        );
        return encodeToolText(formatListe(data));
      }
      case "progression": {
        const episode = asNumber(args.episode);
        if (episode === undefined) return encodeToolError("Argument requis : episode");
        const saved = await ctx.runAction(
          api.anilist.progression,
          compact({
            episode,
            media_id: asNumber(args.media_id),
            titre: asString(args.titre),
          }),
        );
        return encodeToolText(saved);
      }
      case "noter": {
        const note = asNumber(args.note);
        if (note === undefined) return encodeToolError("Argument requis : note");
        const saved = await ctx.runAction(
          api.anilist.noter,
          compact({
            note,
            statut: asStatus(args.statut),
            media_id: asNumber(args.media_id),
            titre: asString(args.titre),
          }),
        );
        return encodeToolText(saved);
      }
      case "en_cours_de_diffusion": {
        const weekly = await ctx.runAction(
          api.anilist.enCoursDeDiffusion,
          compact({ fuseau: asString(args.fuseau) }),
        );
        return encodeToolText(weekly);
      }
      default:
        return encodeToolError(`Outil inconnu : ${name}`);
    }
  } catch (error) {
    return encodeToolError(error instanceof Error ? error.message : "Erreur AniList");
  }
}

function compact<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined),
  ) as T;
}

function asStatus(
  value: unknown,
): "CURRENT" | "PLANNING" | "COMPLETED" | "DROPPED" | "PAUSED" | "REPEATING" | undefined {
  const allowed = ["CURRENT", "PLANNING", "COMPLETED", "DROPPED", "PAUSED", "REPEATING"] as const;
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as (typeof allowed)[number])
    : undefined;
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

export default http;
