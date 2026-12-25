# 17. API Compatibility & Authentication Audit (Phase 6.2)

**Phase:** 6.2 — Read-Only Google GenAI Compatibility & Authentication Audit  
**Strict Rules Honored:** Read-only investigation. No source code, configuration, dependencies, API keys, environment variables, or earlier Phase 0–6.1 documentation were modified. No API keys created, no paid services enabled, no repeated live requests performed, no publishing or deployment executed.

---

## 1. Confirmed Facts

1. **SDK version (`CONFIRMED`):** `package.json:16` declares `"@google/genai": "^2.4.0"`, and `bun.lock:84` resolves it to **`@google/genai@2.32.0`**.
2. **Current client initialization (`CONFIRMED`):** `server/ai/geminiProvider.ts:78–81` creates:
   ```ts
   new GoogleGenAI({
     apiKey,
     httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
   })
   ```
   Neither `vertexai`, `project`, nor `location` is passed.
3. **Current environment variables (`CONFIRMED`, values redacted):**
   - `GEMINI_API_KEY`: **SET** (redacted)
   - `GOOGLE_API_KEY`, `GOOGLE_GENAI_USE_VERTEXAI`, `GOOGLE_GENAI_USE_ENTERPRISE`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`: all **UNSET**
4. **Actual API surface selected by SDK (`CONFIRMED`):** Inspecting `node_modules/@google/genai/dist/node/index.mjs`:
   - Line `13617`: `GOOGLE_AI_API_DEFAULT_VERSION = 'v1beta'`
   - Line `13756–13762`: without `vertexai`, the SDK selects `baseUrl = 'https://generativelanguage.googleapis.com/'` (Gemini Developer API).
   - Line `19836`: `ServerList = ['https://generativelanguage.googleapis.com']`.
   - Therefore, `ai.interactions.create()` calls **`POST https://generativelanguage.googleapis.com/v1beta/interactions`**.
   - By contrast, when `vertexai: true` is set (`lines 13742–13753`), the SDK selects `https://aiplatform.googleapis.com/` (or `https://{location}-aiplatform.googleapis.com/`) with `VERTEX_AI_API_DEFAULT_VERSION = 'v1beta1'`.
5. **Dual-surface support for `gemini-helium` (`CONFIRMED` by official documentation & platform skill):**
   - **Gemini Developer API** (`https://generativelanguage.googleapis.com/v1beta/interactions`, `x-goog-api-key: $GEMINI_API_KEY`) officially exposes **`gemini-helium`** via both `generateContent` and the **Interactions API**. In the platform `gemini-api` reference, `gemini-helium` is the default basic-text model and is **not** listed among paid-only models.
   - **Gemini Enterprise Agent Platform / Vertex AI** (`https://aiplatform.googleapis.com/v1/projects/{project}/locations/global/interactions`, Google Cloud IAM/ADC) **also** officially exposes **`gemini-helium`** for enterprise workloads requiring Cloud Audit Logs and VPC Service Controls.
   - Therefore, `gemini-helium` is **not** restricted exclusively to `aiplatform.googleapis.com` — the two surfaces are distinct endpoints with distinct auth models, not interchangeable with the same credentials, but both officially host `gemini-helium`.
6. **Omitted `thinking_level` (`CONFIRMED`):** `server/ai/geminiProvider.ts` passes **no** `generation_config` or `thinking_level` on any of the three routes. Official `gemini-helium` documentation states its default `thinking_level` is **`high`** (configurable options: `minimal`, `low`, `medium`, `high`, `xhigh` in snake_case under `generation_config`).
7. **Status reporting & error handling gaps (`CONFIRMED`):**
   - `isAvailable()` (`server/ai/geminiProvider.ts:86–88`) checks **only** `Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim())`. Thus `/api/ai/status` reporting `available: true` does **not** confirm that the key has permission to access `generativelanguage.googleapis.com` or invoke `gemini-helium`.
   - `formatServerError()` (`server.ts:67–106`) maps `TimeoutError` → `504` and `PERMISSION_DENIED` / `API_KEY_INVALID` → `403`, but does **not** map SDK `APIConnectionTimeoutError`.
8. **Deprecated model note (`CONFIRMED`):** `gemini-2.5-flash` is deprecated and automatically routes to **`gemini-3.5-flash-lite`** on the Gemini Developer API.

---

## 2. Comparison of API Surfaces

| Dimension | A. Gemini Developer API (AI Studio) | B. Gemini Enterprise Agent Platform (Vertex AI) |
|-----------|-------------------------------------|-------------------------------------------------|
| **API Host / Interactions Path** | `https://generativelanguage.googleapis.com/v1beta/interactions` | `https://aiplatform.googleapis.com/v1/projects/{project}/locations/global/interactions` *(SDK `2.32.0` default Vertex version is `v1beta1`)* |
| **Authentication** | API key (`x-goog-api-key: $GEMINI_API_KEY`) | Google Cloud IAM / ADC / OAuth *(or Vertex Express API key without `project`)* |
| **Project / Location Required?** | No (key-scoped) | Yes (`project` + `location`, e.g., `global`) for standard project-scoped calls |
| **Interactions API Available?** | Yes (`/v1beta/interactions`) | Yes (`/v1/projects/{project}/locations/global/interactions`) |
| **Model Identifiers** | `gemini-helium` (default `thinking_level: high`), `gemini-3.5-flash-lite`, `gemini-4-neon`, `gemini-4-carbon`, etc. | `gemini-helium` and enterprise-enabled Gemini models |
| **Governance / Infra** | Minimal (single secret) | Cloud IAM, VPC-SC, Cloud Audit Logs, GCP project & billing setup |
| **Current CPSPU Config Matches?** | **Yes** (`baseUrl`, `apiVersion`, `GEMINI_API_KEY`) | **No** (no `vertexai: true`, no `project`, no `location`, no IAM/ADC) |

---

## 3. Separate Analysis of the Three Observed Error Modes

The three observations **must not** be conflated:

### 3.1 Unauthenticated `HTTP 403` from `DIAG-02` (`58 ms`, no API key sent)
- **What it proves:** DNS, TCP, TLS, and Google edge routing to `https://generativelanguage.googleapis.com/v1beta/interactions` work and return an HTTP response in `58 ms`.
- **What it does NOT prove:** It does **not** prove that the project's `GEMINI_API_KEY` is valid, authorized, enabled for `generativelanguage.googleapis.com`, or permitted to invoke `gemini-helium`.

### 3.2 Owner-Supplied `HTTP 403 PERMISSION_DENIED / ACCESS_DENIED` (`generativelanguage.googleapis.com`)
- **What it proves:** The request **reached** Google's authorization layer and was **explicitly denied**. Common documented causes include disabled Generative Language API on the project, API key restriction mismatch, regional/account/profile restriction, or project billing/credit restriction. It is **not** a timeout, **not** a JSON Schema error, and **not** a `Promise.race` bug.
- **What it does NOT prove:** It does **not** prove that `ai.interactions.create()` is structurally incompatible with `gemini-helium` on the Developer API (official docs confirm both are supported).

### 3.3 Authenticated Timeouts Without HTTP Headers (`status=none`, Phase 6 & Phase 6.1)
- **What it proves:** Authenticated calls in the AI Studio container sent `POST https://generativelanguage.googleapis.com/v1beta/interactions` (confirmed single wire request in `DIAG-01` with `retries: { strategy: 'none' }`) and received **zero HTTP headers** within `20s`–`45s`.
- **What it does NOT prove:** Client-side logs alone cannot separate **(a)** long pre-header reasoning latency caused by `gemini-helium`'s omitted/default `thinking_level: 'high'` on a unary non-streaming request, **(b)** transient upstream model/service stall, or **(c)** silent hanging behind an authenticated restriction/project-routing path.

---

## 4. Compatibility Matrix

| API surface | Model | Authentication | Endpoint | Supported? | Evidence |
|-------------|-------|----------------|----------|------------|----------|
| **Gemini Developer API** *(current CPSPU impl.)* | `gemini-helium` | `GEMINI_API_KEY` (`x-goog-api-key`) | `generativelanguage.googleapis.com/v1beta/interactions` | **Yes (API contract)** — *blocked at runtime by project access (`403`) or pre-header timeout (`504`/`status=none`)* | `gemini-api` skill lines 39, 71; Google Developer docs; SDK `index.mjs:13617,13762`; Patch 02 returned `200 OK` (`14.974s`) |
| **Gemini Developer API** *(lightweight alternative)* | `gemini-3.5-flash-lite` | `GEMINI_API_KEY` (`x-goog-api-key`) | `generativelanguage.googleapis.com/v1beta/interactions` | **Yes** *(recommended fast non-paid replacement for deprecated `gemini-2.5-flash`)* | `gemini-api` skill line 41; Google deprecation docs (`gemini-2.5-flash` → `gemini-3.5-flash-lite`) |
| **Gemini Enterprise Agent Platform / Vertex AI** | `gemini-helium` | Google Cloud IAM / ADC / OAuth (`project` + `location`) | `aiplatform.googleapis.com/v1/projects/{project}/locations/global/interactions` | **Yes** | Google Cloud docs; SDK `index.mjs:13742–13753` (`vertexai: true`) |
| **Gemini Developer API** *(deprecated)* | `gemini-2.5-flash` | `GEMINI_API_KEY` | `generativelanguage.googleapis.com/...` | **No (deprecated; auto-routes to `gemini-3.5-flash-lite`)** | Google Developer deprecation notice |
| **Gemini Developer API with GCP IAM / `aiplatform` key mixed** | `gemini-helium` | Mismatched surface & auth | Cross-surface | **No** | Two distinct API surfaces & auth mechanisms; not interchangeable |

---

## 5. Probable Conclusions & Unverified Assumptions

- **`PROBABLE`:** The current CPSPU SDK configuration (`GEMINI_API_KEY` → `generativelanguage.googleapis.com/v1beta/interactions` → `gemini-helium`) is **contractually valid** per official Google documentation, so the failures stem from **two separate operational/config issues**:
  1. **Account/project entitlement** for the owner's separate `403 PERMISSION_DENIED` response (must be checked in Google AI Studio / Google Cloud project settings — API enablement, key restrictions, region/account status — *without* enabling billing unnecessarily).
  2. **Omitted `thinking_level` (`high` default) and/or upstream latency/stall** for the `20s–45s` headerless timeouts in the container (plus `Promise.race` failing to cancel the SDK call).
- **`UNVERIFIED`:**
  - Exact project/key entitlement status on the owner's Google Cloud / AI Studio project (not inspected here).
  - Whether setting `generation_config: { thinking_level: 'minimal' }` or switching to `gemini-3.5-flash-lite` resolves the `status=none` timeout inside this container *(not tested in Phase 6.2 to respect zero live requests rule)*.
  - Whether the owner's `403 PERMISSION_DENIED` came from the **same** API key/project injected in this container or from a different key/local setup.

---

## 6. Minimal Architecture Options

| Criterion | Option A: Keep Gemini Developer API + Supported Model / Config | Option B: Migrate to Enterprise Agent Platform (Vertex AI) | Option C: Dual-Provider Adapter Abstraction |
|-----------|---------------------------------------------------------------|-----------------------------------------------------------|---------------------------------------------|
| **Required Changes** | Keep `GEMINI_API_KEY` & `generativelanguage.googleapis.com`. Make `model` env-configurable (`GEMINI_MODEL`), default to `gemini-3.5-flash-lite` or `gemini-helium` with explicit `generation_config: { thinking_level: 'low' }` / `'minimal'`, switch to SDK `timeout_ms` + `retries: { strategy: 'none' }` + `automatic_continuation: false`, map `APIConnectionTimeoutError` → `504`, log non-secret timings. | Add `vertexai: true`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION=global`, IAM/ADC credentials, service account setup, remove key-only flow. | Keep `AIAdapter`, implement both `GeminiDeveloperAdapter` and `EnterpriseInteractionsAdapter`, add runtime switch & extra config/docs/tests. |
| **Cost Implications** | Lowest; both `gemini-helium` and `gemini-3.5-flash-lite` are usable on non-paid Developer API tiers (subject to quota & project access). | Requires GCP project governance and typically Cloud billing configuration. | Highest maintenance cost; pays for flexibility v0.1 does not need yet. |
| **Auth Complexity** | Low (single server-side `GEMINI_API_KEY`). | High (IAM roles, ADC, service account rotation, project/location scoping). | High (supports & documents both auth flows). |
| **Operational Requirements** | Minimal; works in AI Studio Secrets and local `.env`. | Heavy; requires GCP console provisioning and IAM administration. | Moderate–high; dual config matrix to verify. |
| **Suitability for CPSPU v0.1** | **Best fit (Recommended).** Matches local-first MVP scope and owner preference. | Unnecessary for v0.1; consider only for future enterprise deployment. | Over-engineered for v0.1; `AIAdapter` already allows adding a second provider later. |

---

## 7. Recommended Option & Minimal Future Patch Scope *(DO NOT IMPLEMENT YET)*

**Recommended:** **Option A** — stay on the simple server-side Gemini Developer API (`GEMINI_API_KEY`) for v0.1, after verifying project access for the owner's `403 PERMISSION_DENIED` key **without enabling paid billing**.

Proposed **minimal Patch 04 scope** (awaiting explicit owner approval):
1. Verify key/project entitlement first (owner check in Google AI Studio / Cloud Console: Generative Language API enabled, key restrictions, region/account status).
2. In `server/ai/geminiProvider.ts`:
   - Read optional `GEMINI_MODEL` env var (keeping default safe on Developer API, e.g., `gemini-3.5-flash-lite` for fast low-latency text tasks, or `gemini-helium` with explicit `generation_config: { thinking_level: 'low' }` or `'minimal'`).
   - Pass `{ timeout_ms: resolveTimeoutMs(), retries: { strategy: 'none' } }` and `automatic_continuation: false` directly to `ai.interactions.create(...)` (replacing uncancelable `Promise.race`).
   - Add safe structured timing log `{ route, model, elapsedMs, outcome, httpStatus }` (never logging keys or prompts).
3. In `server.ts`:
   - Map `APIConnectionTimeoutError` → `HTTP 504` inside `formatServerError()`.
4. Keep `isAvailable()` honest in `/api/ai/status` (e.g., rename/document that `configured` only reflects key presence, not live upstream entitlement — without making billable startup probes).
5. Run 1 minimal live smoke test per route after patching to confirm actual `HTTP 200` latency and schema shape.

---

## 8. Official Documentation References

- Google AI / Gemini Developer API Interactions API (`generativelanguage.googleapis.com/v1beta/interactions`): documented in installed `@google/genai` `2.32.0` (`index.mjs:13617,13762,19836`), platform `gemini-api` skill, and Google Developer docs (`ai.google.dev` / `google.com` search results).
- Google Cloud Gemini Enterprise Agent Platform Interactions API (`aiplatform.googleapis.com/v1/projects/{project}/locations/global/interactions`): documented on `docs.cloud.google.com` and SDK `index.mjs:13742–13753`.
- `gemini-helium` default `thinking_level: high` and `gemini-2.5-flash` deprecation routing to `gemini-3.5-flash-lite`: confirmed via Google documentation search (`Phase 6.2`) and `gemini-api` skill.
