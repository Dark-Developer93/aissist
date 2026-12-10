/* prettier-ignore-start */

/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as adapters_auth_account from "../adapters/auth/account.js";
import type * as adapters_auth_authenticator from "../adapters/auth/authenticator.js";
import type * as adapters_auth_session from "../adapters/auth/session.js";
import type * as adapters_auth_user from "../adapters/auth/user.js";
import type * as adapters_auth_utils from "../adapters/auth/utils.js";
import type * as adapters_auth_verificationToken from "../adapters/auth/verificationToken.js";
import type * as adapters_convex_account from "../adapters/convex/account.js";
import type * as adapters_convex_authenticator from "../adapters/convex/authenticator.js";
import type * as adapters_convex_index from "../adapters/convex/index.js";
import type * as adapters_convex_session from "../adapters/convex/session.js";
import type * as adapters_convex_user from "../adapters/convex/user.js";
import type * as adapters_convex_utils from "../adapters/convex/utils.js";
import type * as adapters_convex_verificationToken from "../adapters/convex/verificationToken.js";
import type * as admin from "../admin.js";
import type * as aiCalls from "../aiCalls.js";
import type * as assistant_capture from "../assistant/capture.js";
import type * as assistant_chat from "../assistant/chat.js";
import type * as assistant_data from "../assistant/data.js";
import type * as assistant_embeddings from "../assistant/embeddings.js";
import type * as assistant_mutations from "../assistant/mutations.js";
import type * as assistant_retrieval from "../assistant/retrieval.js";
import type * as auth from "../auth.js";
import type * as http from "../http.js";
import type * as lib_admin from "../lib/admin.js";
import type * as lib_aiActivity from "../lib/aiActivity.js";
import type * as lib_aiCallSchema from "../lib/aiCallSchema.js";
import type * as lib_aiStats from "../lib/aiStats.js";
import type * as lib_aiTracking from "../lib/aiTracking.js";
import type * as lib_assistant_proposal from "../lib/assistant/proposal.js";
import type * as lib_assistant_protocol from "../lib/assistant/protocol.js";
import type * as lib_assistant_tools from "../lib/assistant/tools.js";
import type * as lib_assistant_validation from "../lib/assistant/validation.js";
import type * as lib_dates from "../lib/dates.js";
import type * as lib_gemini from "../lib/gemini.js";
import type * as lib_http from "../lib/http.js";
import type * as lib_labels from "../lib/labels.js";
import type * as lib_ownership from "../lib/ownership.js";
import type * as lib_preferences from "../lib/preferences.js";
import type * as lib_rateLimit from "../lib/rateLimit.js";
import type * as lib_smart_duplicates from "../lib/smart/duplicates.js";
import type * as lib_smart_parseQuickAdd from "../lib/smart/parseQuickAdd.js";
import type * as lib_smart_planDay from "../lib/smart/planDay.js";
import type * as lib_smart_planOrder from "../lib/smart/planOrder.js";
import type * as lib_smart_suggestMeta from "../lib/smart/suggestMeta.js";
import type * as lib_smart_weeklyReview from "../lib/smart/weeklyReview.js";
import type * as lib_suggestParse from "../lib/suggestParse.js";
import type * as lib_systemData from "../lib/systemData.js";
import type * as lib_todoFilters from "../lib/todoFilters.js";
import type * as migrations_embeddings from "../migrations/embeddings.js";
import type * as preferences from "../preferences.js";
import type * as queries_ai from "../queries/ai.js";
import type * as queries_labels from "../queries/labels.js";
import type * as queries_projects from "../queries/projects.js";
import type * as queries_search from "../queries/search.js";
import type * as queries_subTodos from "../queries/subTodos.js";
import type * as queries_todos from "../queries/todos.js";
import type * as smart_data from "../smart/data.js";
import type * as smart_duplicates from "../smart/duplicates.js";
import type * as smart_planDay from "../smart/planDay.js";
import type * as smart_quickAdd from "../smart/quickAdd.js";
import type * as smart_suggest from "../smart/suggest.js";
import type * as smart_weeklyReview from "../smart/weeklyReview.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  "adapters/auth/account": typeof adapters_auth_account;
  "adapters/auth/authenticator": typeof adapters_auth_authenticator;
  "adapters/auth/session": typeof adapters_auth_session;
  "adapters/auth/user": typeof adapters_auth_user;
  "adapters/auth/utils": typeof adapters_auth_utils;
  "adapters/auth/verificationToken": typeof adapters_auth_verificationToken;
  "adapters/convex/account": typeof adapters_convex_account;
  "adapters/convex/authenticator": typeof adapters_convex_authenticator;
  "adapters/convex/index": typeof adapters_convex_index;
  "adapters/convex/session": typeof adapters_convex_session;
  "adapters/convex/user": typeof adapters_convex_user;
  "adapters/convex/utils": typeof adapters_convex_utils;
  "adapters/convex/verificationToken": typeof adapters_convex_verificationToken;
  admin: typeof admin;
  aiCalls: typeof aiCalls;
  "assistant/capture": typeof assistant_capture;
  "assistant/chat": typeof assistant_chat;
  "assistant/data": typeof assistant_data;
  "assistant/embeddings": typeof assistant_embeddings;
  "assistant/mutations": typeof assistant_mutations;
  "assistant/retrieval": typeof assistant_retrieval;
  auth: typeof auth;
  http: typeof http;
  "lib/admin": typeof lib_admin;
  "lib/aiActivity": typeof lib_aiActivity;
  "lib/aiCallSchema": typeof lib_aiCallSchema;
  "lib/aiStats": typeof lib_aiStats;
  "lib/aiTracking": typeof lib_aiTracking;
  "lib/assistant/proposal": typeof lib_assistant_proposal;
  "lib/assistant/protocol": typeof lib_assistant_protocol;
  "lib/assistant/tools": typeof lib_assistant_tools;
  "lib/assistant/validation": typeof lib_assistant_validation;
  "lib/dates": typeof lib_dates;
  "lib/gemini": typeof lib_gemini;
  "lib/http": typeof lib_http;
  "lib/labels": typeof lib_labels;
  "lib/ownership": typeof lib_ownership;
  "lib/preferences": typeof lib_preferences;
  "lib/rateLimit": typeof lib_rateLimit;
  "lib/smart/duplicates": typeof lib_smart_duplicates;
  "lib/smart/parseQuickAdd": typeof lib_smart_parseQuickAdd;
  "lib/smart/planDay": typeof lib_smart_planDay;
  "lib/smart/planOrder": typeof lib_smart_planOrder;
  "lib/smart/suggestMeta": typeof lib_smart_suggestMeta;
  "lib/smart/weeklyReview": typeof lib_smart_weeklyReview;
  "lib/suggestParse": typeof lib_suggestParse;
  "lib/systemData": typeof lib_systemData;
  "lib/todoFilters": typeof lib_todoFilters;
  "migrations/embeddings": typeof migrations_embeddings;
  preferences: typeof preferences;
  "queries/ai": typeof queries_ai;
  "queries/labels": typeof queries_labels;
  "queries/projects": typeof queries_projects;
  "queries/search": typeof queries_search;
  "queries/subTodos": typeof queries_subTodos;
  "queries/todos": typeof queries_todos;
  "smart/data": typeof smart_data;
  "smart/duplicates": typeof smart_duplicates;
  "smart/planDay": typeof smart_planDay;
  "smart/quickAdd": typeof smart_quickAdd;
  "smart/suggest": typeof smart_suggest;
  "smart/weeklyReview": typeof smart_weeklyReview;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

/* prettier-ignore-end */
