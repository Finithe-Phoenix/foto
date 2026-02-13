# Copilot Analytics Dashboard

This repository is a modular frontend dashboard for Copilot and HEET metrics, with a dedicated
Release Frequency (RF) module, interactive tree filtering and PowerPoint export support.

## Table of Contents

1. [Overview](#overview)
2. [Requirements](#requirements)
3. [Quick Start](#quick-start)
4. [Project Structure](#project-structure)
5. [Configuration](#configuration)
6. [Architecture](#architecture)
7. [Release Frequency (RF)](#release-frequency-rf)
8. [Interactive RF Tree](#interactive-rf-tree)
9. [PPTX Export](#pptx-export)
10. [Testing](#testing)
11. [Validation Checklist](#validation-checklist)
12. [Troubleshooting](#troubleshooting)
13. [Performance And Optimization](#performance-and-optimization)
14. [Contributing](#contributing)

## Overview

The app is organized by module to keep UI, API, state, and network logic independent.

- Core modules: auth, cache, config, network, data-store, charts, pptx.
- API modules: user, individual, bulk, personal, country, distribution, quickstats, dora, release-frequency.
- UI modules: sidebar, breadcrumb, filters, toast, progress, theme, i18n, tooltip.
- Tests: Vitest unit tests by module and feature.

## Requirements

- Node.js 18+ (LTS preferred)
- Modern browser with ES Modules support
- Access to required API endpoints
- Optional: local HTTPS if your environment blocks mixed content

## Quick Start

```bash
npm install
npm run dev
```

Then open:

```text
http://localhost:8000/index.html
```

Notes:
- Do not open with `file://` because the app uses module imports.
- On Windows, if `python3` is not available, change `dev` script in `package.json` to:
  - `python -m http.server 8000`

## Project Structure

```text
foto/
+-- index.html
+-- css/
|   +-- base.css
|   +-- variables.css
|   +-- layout.css
|   +-- components.css
|   +-- charts.css
|   +-- login.css
+-- js/
|   +-- auth.js
|   +-- cache.js
|   +-- charts.js
|   +-- config.js
|   +-- data-store.js
|   +-- data.js
|   +-- main.js
|   +-- network.js
|   +-- period-navigation.js
|   +-- pptx.js
|   +-- pptx-generators.js
|   +-- table.js
|   +-- utils.js
|   +-- api/
|   |   +-- index.js
|   |   +-- user.js
|   |   +-- individual.js
|   |   +-- bulk.js
|   |   +-- personal.js
|   |   +-- country.js
|   |   +-- distribution.js
|   |   +-- quickstats.js
|   |   +-- dora.js
|   |   +-- release-frequency.js
|   |   +-- release-frequency-adapter.js
|   +-- ui/
|       +-- index.js
|       +-- sidebar.js
|       +-- breadcrumb.js
|       +-- toast.js
|       +-- progress.js
|       +-- filters.js
|       +-- theme.js
|       +-- i18n.js
|       +-- mobile.js
|       +-- tooltip.js
+-- tests/
|   +-- api/
|   |   +-- release-frequency-adapter.test.js
|   |   +-- release-frequency.test.js
|   |   +-- release-frequency-optimization.test.js
|   +-- ui/
+-- package.json
+-- vitest.config.js
```

## Configuration

Primary source: `js/config.js`.

Common settings include:
- API base URLs
- Tokens and authorization header format
- HTTP timeouts and retry values
- Concurrency limits
- Default RF period and KPIs defaults

Validation rule:
- `Release Frequency` endpoints can return empty and partial responses; adapter logic is defensive and
  tolerant to missing fields.

Useful environment values:
- `copilotToken` and `HEET` token strategy (if loaded from runtime context)
- App name and app id values for API headers
- Cache TTLs and max concurrent calls (set per module if needed)

## Architecture

High-level flow:

1. User interaction in UI module triggers RF module event.
2. RF module resolves scope state from `data-store`.
3. RF API layer fetches required data through `network.js` (`fetchWithRetry`, queue, timeout).
4. `release-frequency-adapter.js` normalizes payloads:
   - `normalizeReleaseFrequencyRows`
   - `normalizeMetricsPayloadToMonthlyRows`
   - `normalizeSscMetricsPayloadToMonthlyRows`
   - `normalizeReleaseFrequencyV1Payload`
   - `normalizeReleaseFrequencyV1ChangesBuckets`
   - `normalizePodsV1Payload`
   - `normalizePodsV1MetricsPayload`
5. Normalized rows are sent to charts and summary cards.
6. State is persisted in `releaseFreqData` and UI modules render updates.

Critical modules:
- `js/api/release-frequency.js` (coordination, tree state, PPTX flow)
- `js/api/release-frequency-adapter.js` (payload normalization + validation)
- `js/cache.js` (shared TTL + in-memory maps)
- `js/network.js` (retry + concurrency queue)
- `js/ui/progress.js` and `js/ui/toast.js` (feedback)

## Release Frequency (RF)

Endpoints consumed:
- `/metrics/release-frequency/v1`
- `/metrics/release-frequency/v1/changes`
- `/changes/v1`
- `/pods/v1`
- `/pods/v1/{podId}`
- `/pods/v1/{podId}/changes`
- `/pods/v1/{podId}/members`

What RF calculates:
- Filter and normalize only production changes (`productionSystem === true`).
- Aggregate monthly counts and derive:
  - Monthly RF
  - YTD RF
  - Delta RF between months
  - Headcount-related derived values (when available)

Cache + request strategy:
- Endpoint cache with TTL and cap.
- In-flight dedupe maps for repeated calls.
- Concurrent request queue with configurable cap.
- Debounced tree interactions.
- Fallback flow: prefer scoped pods/person endpoints, fallback to central `changes` query when required.

### RF behavior rules
- Do not block UI for cache hits.
- Keep partial results when possible.
- Use safe fallback values (`--`) and non-blocking toasts for recoverable failures.
- Cancel in-flight scope changes when user switches context quickly.

## Interactive RF Tree

The RF hierarchy supports:
- Organization scope
- Pod scope
- Person scope

Behavior:
- Lazy load pod/member subnodes.
- Keep selected nodes in local scope state.
- Debounce rapid expand/select interactions.
- Preserve node expansion state where possible to reduce redraw.

Validation:
- Expanding the same node repeatedly should not issue unlimited duplicate requests.
- Tree selections should re-filter RF rows and re-render charts without full app reload.

## PPTX Export

RF includes an editable slide deck generation flow.

Features:
- Dynamic load of `PptxGenJS`.
- Multi-slide deck: cover, summary, trend, releases/capacity and monthly detail.
- Editable elements (text/charts/table) generated in browser.

How to use:
1. Load RF data and select desired scope.
2. Trigger RF PPTX action from RF UI.
3. Confirm generated file download.

Known constraints:
- Browser must allow script injection and blob/file download.
- Very large ranges can increase export time.

## Testing

Core scripts:

```bash
npm test           # watch mode
npm run test:run   # single run
npm run test:ui    # Vitest UI
npm run test:coverage
npm run test:rf
npm run test:rf:coverage
npm run test:rf:coverage:check
```

RF-focused test files:
- `tests/api/release-frequency-adapter.test.js`
- `tests/api/release-frequency.test.js`
- `tests/api/release-frequency-optimization.test.js`

RF coverage guardrails:
- `npm run test:rf:coverage:check` fails if coverage drops below:
- `js/api/release-frequency.js`: lines/statements >= 70, functions >= 80, branches >= 55
- `js/api/release-frequency-adapter.js`: lines/statements >= 70, functions >= 80, branches >= 55

Test coverage intent:
- Normalization logic and defensive parsing
- RF metric calculations and edge cases
- Cache/TTL/in-flight behavior
- Tree operations and debounced events
- PPTX generation entry flow
- Fallback behavior when APIs respond partially

## Validation Checklist

Use this before release:

1. Setup
- Run `npm run test:run`.
- Start app with `npm run dev` and open `index.html`.

2. API integration checks
- Confirm `/metrics/release-frequency/v1` loads.
- Switch org/pod/person scopes and verify cache hits after first load.
- Confirm missing/partial fields do not crash UI.

3. Tree checks
- Expand/collapse same pod node multiple times; duplicate requests should be capped.
- Select person nodes and verify chart updates.
- Change scope quickly and ensure no stale data flash.

4. PPTX checks
- Generate RF PPTX and validate file opens with expected slides.
- Ensure scope and period labels are correct.

5. Regression checks
- Reload app and verify default scope loads.
- Verify previous loaded scopes still render from cache when valid.

## Troubleshooting

Common issues and fixes:

- App shows blank dashboard
  - Check console for import/module loading errors.
  - Confirm `npm run dev` is serving root (`index.html`) and no blocked CORS policy.
  - Verify API base URLs in `js/config.js`.

- RF loads forever or throws timeouts
  - Reduce configured date range and retry.
  - Confirm token/header presence for HEET calls.
  - Check network concurrency limits in `js/config.js`.

- Tree requests repeat too often
  - Confirm debounce interval and in-flight dedupe are enabled.
  - Verify repeated node IDs are stable (normalized node id generation).

- PPTX export does not start
  - Verify browser allows blob downloads.
  - Ensure RF data has at least one rendered row before export.
  - Check console for `PptxGenJS` loading errors.

- Empty rows / `--` values in charts
  - Expected when API response has missing `productionSystem`, date fields or headcount fields.
  - Confirm fallback responses are being used in `release-frequency.js`.

## Performance and Optimization

Current RF protections already implemented:
- Debounced tree actions
- Response cache with TTL cleanup
- Request dedupe for parallel calls
- Concurrency caps and batching
- Structured cloning guardrails for cache isolation

Tuning suggestions:
- Reduce TTL for high-churn environments.
- Reduce concurrency if API rate limits appear.
- Increase debounce only if UX is too aggressive on tree interactions.

## Contributing

1. Keep modules single-purpose.
2. Prefer extending adapters for API shape changes rather than logic duplication in UI/API modules.
3. Add/adjust unit tests for every logic change.
4. Validate in test suite and with at least one browser smoke run.

## License

ISC (see `package.json`).
