import { defineSchema } from "convex/server";

// AniList reste la source de vérité. Pas de tables locales :
// le MCP lit et écrit directement via GraphQL.
export default defineSchema({});
