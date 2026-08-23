import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pickMediaId } from "../convex/lib/anilistClient.ts";
import { pickProtocol, TOOLS } from "../convex/lib/mcp.ts";

describe("outils MCP", () => {
  it("expose exactement les cinq outils demandés", () => {
    assert.deepEqual(
      TOOLS.map((tool) => tool.name),
      ["chercher", "ma_liste", "progression", "noter", "en_cours_de_diffusion"],
    );
  });

  it("négocie une version de protocole connue", () => {
    assert.equal(pickProtocol("2025-03-26"), "2025-03-26");
    assert.equal(pickProtocol("2099-01-01"), "2025-03-26");
  });
});

describe("pickMediaId", () => {
  const frieren = {
    id: 154587,
    title: { romaji: "Sousou no Frieren", english: "Frieren: Beyond Journey's End", native: "葬送のフリーレン" },
    episodes: 28,
    format: "TV",
    status: "FINISHED",
    seasonYear: 2023,
    siteUrl: "https://anilist.co/anime/154587",
  };
  const other = {
    ...frieren,
    id: 1,
    title: { romaji: "Frieren Movie", english: null, native: null },
  };

  it("prend le match exact", () => {
    const picked = pickMediaId([other, frieren], "Frieren: Beyond Journey's End");
    assert.deepEqual(picked, { id: 154587 });
  });

  it("signale l'ambiguïté sinon", () => {
    const picked = pickMediaId([frieren, other], "frieren");
    assert.ok("ambiguous" in picked);
  });
});
