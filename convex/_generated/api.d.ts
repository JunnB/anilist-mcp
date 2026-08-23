/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as anilist from "../anilist.js";
import type * as health from "../health.js";
import type * as http from "../http.js";
import type * as lib_anilistClient from "../lib/anilistClient.js";
import type * as lib_format from "../lib/format.js";
import type * as lib_mcp from "../lib/mcp.js";
import type * as lib_types from "../lib/types.js";
import type * as lib_validators from "../lib/validators.js";
import type * as lib_week from "../lib/week.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  anilist: typeof anilist;
  health: typeof health;
  http: typeof http;
  "lib/anilistClient": typeof lib_anilistClient;
  "lib/format": typeof lib_format;
  "lib/mcp": typeof lib_mcp;
  "lib/types": typeof lib_types;
  "lib/validators": typeof lib_validators;
  "lib/week": typeof lib_week;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
