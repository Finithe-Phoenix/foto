// ═══════════════════════════════════════════════════════════════════════════
// RELEASE FREQUENCY - HEET METRICS MODULE
// ═══════════════════════════════════════════════════════════════════════════
//
// ┌─────────────────────────────────────────────────────────────────────────┐
// │  API DOCUMENTATION - HEET Changes v1                                    │
// ├─────────────────────────────────────────────────────────────────────────┤
// │                                                                         │
// │  ENDPOINT: GET /changes/v1                                              │
// │  BASE URL: https://api.heet.uk.hsbc/api/changes/v1                      │
// │  AUTH:     authorization header (token Bearer o usuario corporativo)     │
// │  HEADERS:  accept: text/plain                                           │
// │                                                                         │
// │  QUERY PARAMETERS:                                                      │
// │  ┌──────────────────┬────────┬──────┬───────────────────────────────┐   │
// │  │ Parameter        │ Type   │ Req  │ Example                       │   │
// │  ├──────────────────┼────────┼──────┼───────────────────────────────┤   │
// │  │ businessUnitId   │ string │  No  │ "RTN07438"                    │   │
// │  │ businessUnitName │ string │  No  │ "GPSTech RTP"                 │   │
// │  │ level2           │ string │  No  │ "CIB Technology"              │   │
// │  │ level3           │ string │  No  │ "GPS Technology"              │   │
// │  │ level4           │ string │  No  │ "GPSTech Domestic&Emerging"   │   │
// │  │ level5           │ string │  No  │ "GPSTech RTP"                 │   │
// │  │ fields           │ array  │  No  │ Select specific fields        │   │
// │  │ afterDateTime *  │ string │ YES  │ "2025-12-15T22:34:40Z"       │   │
// │  │ beforeDateTime   │ string │  No  │ "2026-02-12T22:34:40Z"       │   │
// │  │ assignedToPsid   │ string │  No  │ PSID filter                   │   │
// │  │ assignmentGroup  │ string │  No  │ Group filter                  │   │
// │  │ type             │ string │  No  │ "normal"                      │   │
// │  │ status           │ string │  No  │ "Closed","Canceled"           │   │
// │  │ requestedByPsid  │ string │  No  │ Requester PSID                │   │
// │  │ category         │ string │  No  │ "Software","Security Patching"│   │
// │  │ impact           │ string │  No  │ "3 - Low"                     │   │
// │  │ purpose          │ string │  No  │ Purpose filter                │   │
// │  └──────────────────┴────────┴──────┴───────────────────────────────┘   │
// │                                                                         │
// │  RESPONSE: Array of Change Objects                                      │
// │  {                                                                      │
// │    "changeId": "CHG6439521",                                            │
// │    "leadTimeToDeploy": { "status": "CHANGE_NOT_ELIGIBLE" },             │
// │    "plannedEndDate": "2025-12-16T02:30:00Z",                            │
// │    "plannedStartDate": "2025-12-15T14:30:00Z",                          │
// │    "actualEndDate": "2025-12-31T02:58:20Z",         // optional         │
// │    "actualStartDate": "2025-12-30T05:30:21Z",       // optional         │
// │    "assignmentGroup": "HTSA-INM-UPI-App-Support",                       │
// │    "businessService": "UPI-INM",                                        │
// │    "category": "Informational",                                         │
// │    "closeCode": "Not Executed" | "Successful",                          │
// │    "productionSystem": true | false,    // ← CRITICAL for RF metric     │
// │    "purpose": "Resiliency – Improve availability/security",             │
// │    "status": "Canceled" | "Closed",                                     │
// │    "subCloseCode": "Not Executed" | "Implemented without impact",       │
// │    "type": "normal",                                                    │
// │    "impact": "3 - Low",                 // optional                     │
// │    "risk": "Low",                       // optional                     │
// │    "organisation": {                                                    │
// │      "level2": "CIB Technology",                                        │
// │      "level3": "GPS Technology",                                        │
// │      "level4": "GPSTech Domestic&Emerging",                             │
// │      "level5": "GPSTech RTP"                                            │
// │    },                                                                   │
// │    "requestedBy": { "psid": "CP001886", "name": "Rahul Dahale" },      │
// │    "assignedTo":  { "psid": "CP001564", "name": "Mukesh Tadi" },       │
// │    "numberOfArtifacts": 0,                                              │
// │    "numberOfChangedApplications": 1,                                    │
// │    "description": "..."                                                 │
// │  }                                                                      │
// │                                                                         │
// │  BUSINESS RULES:                                                        │
// │  - Only changes where productionSystem === true count as "Releases"     │
// │  - RF Monthly = 10 × (Releases / Headcount) × (365 / Calendar Days)    │
// │  - RF YTD = 10 × (YTD Releases / YTD AVG Headcount) × (365 / YTD Days)│
// │  - Headcount data: TBD (may come from separate API or config)           │
// │                                                                         │
// └─────────────────────────────────────────────────────────────────────────┘

import { HEET_API_BASE, HEET_API_TOKEN, HEET_API_AUTHORIZATION, HEET_APP_NAME, CONCURRENCY_CONFIG } from '../config.js';
import { releaseFreqData } from '../data-store.js';
import { showToast } from '../ui/toast.js';
import {
    showLoadingProgress, hideLoadingProgress, updateProgress
} from '../ui/progress.js';
import { fetchWithRetry, ConcurrencyQueue } from '../network.js';
import {
    normalizeReleaseFrequencyRows,
    normalizeMetricsPayloadToMonthlyRows,
    normalizeSscMetricsPayloadToMonthlyRows,
    normalizeReleaseFrequencyV1Payload,
    normalizeReleaseFrequencyV1ChangesBuckets,
    normalizePodsV1Payload,
    normalizePodsV1MetricsPayload,
    isProductionChange
} from './release-frequency-adapter.js';

// Chart.js instances
let rfCharts = {
    ytd: null,
    monthly: null,
    releasesHeadcount: null,
    yoy: null
};

const RF_ENDPOINT_CACHE_TTL_MS = 5 * 60 * 1000;
const RF_LOAD_CACHE_TTL_MS = 90 * 1000;
const RF_MAX_CACHE_ENTRIES = 200;
const RF_PERSON_ROWS_TTL_MS = 5 * 60 * 1000;
const RF_PERSON_ROWS_MAX_CACHE_ENTRIES = 200;
const RF_TREE_ACTION_DEBOUNCE_MS = 180;
const RF_FALLBACK_CHANGES_RANGE_CONCURRENCY = 2;
const RF_FALLBACK_CHANGES_RANGE_MAX_MONTHS = 36;
const RF_YEARLY_CHANGES_CONCURRENCY = 2;
const RF_YEARLY_CHANGES_LOOKUP_CONCURRENCY = 4;
const RF_MAX_CHANGE_LOOKUPS = 120;
const RF_LOAD_PROGRESS_STEPS = 8;
const RF_NO_AUTH_CACHE_MAX_ENTRIES = 256;
const RF_HTTP_CONCURRENCY = (() => {
    const configured = Number(CONCURRENCY_CONFIG?.MAX_CONCURRENT_USERS);
    if (!Number.isFinite(configured) || configured <= 0) return 6;
    return Math.min(12, Math.max(2, Math.round(configured / 2)));
})();
const RF_PPTX_LIBRARY_SRC = 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js';
const RF_DEFAULT_CHANGE_FIELDS = Object.freeze([
    'changeId',
    'plannedStartDate',
    'plannedEndDate',
    'productionSystem'
]);
const RF_MEMBER_ROLE_FALLBACK = 'Unspecified';
const RF_CODING_ROLE_HINTS = Object.freeze([
    'engineer',
    'developer',
    'software',
    'sre',
    'devops',
    'programmer',
    'qa automation',
    'automation',
    'full stack',
    'frontend',
    'backend',
    'tech lead',
    'technical lead',
    'architect'
]);
const RF_NON_CODING_ROLE_HINTS = Object.freeze([
    'manager',
    'product owner',
    'product manager',
    'scrum',
    'project manager',
    'delivery manager',
    'business analyst',
    'analyst',
    'director',
    'head',
    'chief',
    'coordinator',
    'support',
    'administrator'
]);

const rfEndpointCache = new Map();
const rfEndpointInFlight = new Map();
const rfLoadInFlight = new Map();
const rfLoadResultCache = new Map();
const rfTreeBuildInFlight = new Map();
const rfTreeSelectionInFlight = new Map();
const rfTreePersonInFlight = new Map();
const rfTreeRenderTimers = new Map();
const rfTreeActionTimers = new Map();
const rfRequestQueue = new ConcurrencyQueue(RF_HTTP_CONCURRENCY);
const rfNoAuthEndpointCache = new Set();
let rfTreeEventsBound = false;
let rfTreeEventsContainer = null;
let rfPreferredAuthorization = null;
let rfPodsV1TreeScopeKey = null;
let rfPodsV1MetricsTreeScopeKey = null;
const rfPodV1ByIdTreeScopeKeys = new Map();
let rfTreePayloadRowsCache = new WeakMap();
let rfPptxLibraryLoadPromise = null;
let rfTreeSelectionSequence = 0;
let rfTreeRenderRequestId = 0;
let rfLoadExecutionVersion = 0;
let rfLoadActiveRequestCount = 0;
let rfLastReleaseFreqViewState = null;

function buildNoAuthEndpointCandidates(endpointPath) {
    const normalizedPath = (endpointPath || '').trim() || '/';
    const path = normalizedPath === '/' ? '/' : normalizedPath.replace(/\/+$/, '');
    const normalizedWithoutApiPrefix = path.startsWith('/api/')
        ? path.slice(4)
        : path;
    const familyPrefix = normalizedWithoutApiPrefix !== path ? '/api' : '';
    const candidates = new Set([path]);
    const addFamily = (pattern) => {
        if (familyPrefix) {
            candidates.add(`${familyPrefix}${pattern}`);
        } else {
            candidates.add(pattern);
        }
    };

    if (/^\/pods\/v1\/[^/]+\/changes$/.test(normalizedWithoutApiPrefix)) {
        addFamily('/pods/v1/*/changes');
    }
    if (/^\/pods\/v1\/[^/]+\/members$/.test(normalizedWithoutApiPrefix)) {
        addFamily('/pods/v1/*/members');
    }
    if (/^\/pods\/v1\/[^/]+$/.test(normalizedWithoutApiPrefix)) {
        addFamily('/pods/v1/*');
    }
    if (/^\/changes\/v1\/[^/]+$/.test(normalizedWithoutApiPrefix)) {
        addFamily('/changes/v1/*');
    }

    return Array.from(candidates);
}

function isNoAuthEndpointCached(endpointPath) {
    return buildNoAuthEndpointCandidates(endpointPath).some((candidate) => rfNoAuthEndpointCache.has(candidate));
}

function cacheNoAuthEndpoint(endpointPath) {
    for (const candidate of buildNoAuthEndpointCandidates(endpointPath)) {
        if (rfNoAuthEndpointCache.has(candidate)) {
            rfNoAuthEndpointCache.delete(candidate);
        }
        rfNoAuthEndpointCache.add(candidate);
        while (rfNoAuthEndpointCache.size > RF_NO_AUTH_CACHE_MAX_ENTRIES) {
            const oldest = rfNoAuthEndpointCache.values().next();
            if (oldest.done) break;
            rfNoAuthEndpointCache.delete(oldest.value);
        }
    }
}

function isCurrentTreeRenderRequest(treeKey, requestId) {
    return rfTreeRenderTimers.get(treeKey) === requestId;
}

function getTreeActionSchedulerKey(scope, key) {
    return `${scope}:${key}`;
}

function parsePersonIdentifierFromNodeId(nodeId) {
    const text = normalizeTextValue(nodeId);
    if (!text) return '';
    const segments = text.split(':');
    const personSegment = segments.slice(2).join(':') || segments[segments.length - 1] || '';
    try {
        return decodeURIComponent(personSegment);
    } catch (_) {
        return personSegment;
    }
}

function normalizePersonIdentifier(value, fallback = '') {
    const normalized = normalizeTextValue(value);
    return normalized || normalizeTextValue(fallback);
}

function scheduleReleaseFreqTreeTask(taskKey, action, options = {}) {
    if (!taskKey || typeof action !== 'function') return;

    const existing = rfTreeActionTimers.get(taskKey);
    if (existing?.timerId) {
        clearTimeout(existing.timerId);
    }

    const delayMs = Number.isFinite(options.delayMs) ? Math.max(0, options.delayMs) : RF_TREE_ACTION_DEBOUNCE_MS;
    const onError = typeof options.onError === 'function' ? options.onError : null;

    const timerId = setTimeout(() => {
        rfTreeActionTimers.delete(taskKey);
        Promise.resolve()
            .then(action)
            .catch((error) => {
                if (onError) {
                    onError(error);
                } else {
                    console.warn('[ReleaseFreq] Tree action failed:', error);
                }
            });
    }, delayMs);

    rfTreeActionTimers.set(taskKey, { timerId });
}

function createPptxScriptElement(src) {
    if (typeof document === 'undefined') {
        return Promise.reject(new Error('DOM is not available for script loading'));
    }

    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
        return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`Failed to load script: ${src}`));
        document.head.appendChild(script);
    });
}

function ensureReleaseFreqPptxLibrary() {
    if (typeof window !== 'undefined' && typeof window.PptxGenJS !== 'undefined') {
        return Promise.resolve();
    }

    if (rfPptxLibraryLoadPromise) {
        return rfPptxLibraryLoadPromise;
    }

    const loader = async () => {
        const externalLoad = typeof globalThis.loadScript === 'function'
            ? globalThis.loadScript
            : createPptxScriptElement;

        await externalLoad(RF_PPTX_LIBRARY_SRC);

        if (typeof window === 'undefined' || typeof window.PptxGenJS === 'undefined') {
            throw new Error('PptxGenJS is not available after loading the library');
        }
    };

    rfPptxLibraryLoadPromise = loader().catch((error) => {
        rfPptxLibraryLoadPromise = null;
        throw error;
    });

    return rfPptxLibraryLoadPromise;
}

function releaseFreqFormatNumber(value, digits = 1) {
    if (value === null || value === undefined || Number.isNaN(value)) return '--';
    return Number(value).toLocaleString(undefined, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
    });
}

function cloneForCache(value) {
    if (value === undefined || value === null) return value;
    if (typeof structuredClone === 'function') {
        try {
            return structuredClone(value);
        } catch (_) {
            // Fallback to JSON clone for plain payloads.
        }
    }
    try {
        return JSON.parse(JSON.stringify(value));
    } catch (_) {
        return value;
    }
}

function pruneCacheMap(map, maxEntries = RF_MAX_CACHE_ENTRIES) {
    while (map.size > maxEntries) {
        const oldestKey = map.keys().next().value;
        map.delete(oldestKey);
    }
}

function getCachedValue(map, key) {
    const entry = map.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
        map.delete(key);
        return null;
    }
    if (map instanceof Map) {
        map.delete(key);
        map.set(key, entry);
    }
    return entry.value;
}

function setCachedValue(map, key, value, ttlMs, cloneValue = true) {
    map.set(key, {
        value: cloneValue ? cloneForCache(value) : value,
        expiresAt: Date.now() + ttlMs
    });
    pruneCacheMap(map);
}

function normalizeChangeFields(fields = []) {
    if (!Array.isArray(fields)) {
        return [];
    }

    return [...new Set(fields
        .map((field) => (field === undefined || field === null ? '' : String(field).trim()))
        .filter(field => field))].sort();
}

function buildCacheSafeKeyPart(value) {
    return encodeURIComponent(String(value ?? '').trim());
}

function buildReleaseFreqChangesCacheKey(config = {}, params = {}, fields = []) {
    const normalizedYears = normalizeYearsForKey(config.years);
    return [
        'rf:changes-v1:list',
        `bu=${buildCacheSafeKeyPart(config.buCode)}`,
        `buName=${buildCacheSafeKeyPart(config.buName)}`,
        `level=${buildCacheSafeKeyPart(config.orgLevel)}`,
        `org=${buildCacheSafeKeyPart(config.orgName)}`,
        `assigned=${buildCacheSafeKeyPart(config.assignedToPsid || params.assignedToPsid)}`,
        `requested=${buildCacheSafeKeyPart(config.requestedByPsid || params.requestedByPsid)}`,
        `after=${buildCacheSafeKeyPart(params.afterDateTime || '')}`,
        `before=${buildCacheSafeKeyPart(params.beforeDateTime || '')}`,
        `years=${buildCacheSafeKeyPart(normalizedYears)}`,
        `fields=${buildCacheSafeKeyPart(normalizeChangeFields(fields).join(','))}`
    ].join('|');
}

function buildReleaseFreqV1ChangesMonthCacheKey(config = {}, date, fields = []) {
    return [
        'rf:changes-v1:month',
        `date=${buildCacheSafeKeyPart(date || '')}`,
        `bu=${buildCacheSafeKeyPart(config.buCode)}`,
        `buName=${buildCacheSafeKeyPart(config.buName)}`,
        `level=${buildCacheSafeKeyPart(config.orgLevel)}`,
        `org=${buildCacheSafeKeyPart(config.orgName)}`,
        `years=${buildCacheSafeKeyPart(normalizeYearsForKey(config.years))}`,
        `fields=${buildCacheSafeKeyPart(normalizeChangeFields(fields).join(','))}`
    ].join('|');
}

function getPersonRowsCache() {
    if (!releaseFreqData.personRowsByPsid || typeof releaseFreqData.personRowsByPsid !== 'object') {
        releaseFreqData.personRowsByPsid = {};
    }
    return releaseFreqData.personRowsByPsid;
}

function prunePersonRowsCache() {
    const personCache = getPersonRowsCache();
    const entries = Object.entries(personCache).filter(([, value]) => value && typeof value === 'object');
    if (entries.length <= RF_PERSON_ROWS_MAX_CACHE_ENTRIES) return;

    const sorted = entries.slice().sort((a, b) => {
        const aFetched = Number(a[1]?.fetchedAt || 0);
        const bFetched = Number(b[1]?.fetchedAt || 0);
        return aFetched - bFetched;
    });

    while (sorted.length > RF_PERSON_ROWS_MAX_CACHE_ENTRIES) {
        const [expiredKey] = sorted.shift();
        delete personCache[expiredKey];
    }
}

function getCachedPersonRows(cacheKey) {
    const personCache = getPersonRowsCache();
    const entry = personCache[cacheKey];
    if (!entry || !Array.isArray(entry.rows)) return null;
    if (!Number.isFinite(entry.expiresAt) || entry.expiresAt <= Date.now()) {
        delete personCache[cacheKey];
        return null;
    }
    return cloneForCache(entry.rows);
}

function setCachedPersonRows(cacheKey, rows) {
    const personCache = getPersonRowsCache();
    const now = Date.now();
    personCache[cacheKey] = {
        rows: cloneForCache(rows),
        fetchedAt: now,
        expiresAt: now + RF_PERSON_ROWS_TTL_MS
    };
    prunePersonRowsCache();
}

function getTreeSelectionScopeKey(config = {}) {
    return buildReleaseFreqTreeScopeKey(config);
}

function getCachedPodV1PayloadForScope(podId, scopeKey) {
    if (!podId) return null;
    if (!releaseFreqData.podV1ById || typeof releaseFreqData.podV1ById !== 'object') return null;

    const podPayload = releaseFreqData.podV1ById[podId];
    if (!podPayload) return null;

    const cachedScope = rfPodV1ByIdTreeScopeKeys.get(podId);
    if (scopeKey && cachedScope !== scopeKey) return null;

    return podPayload;
}

function isSameSelection(treeState, type, id, config = {}) {
    const scopeKey = getTreeSelectionScopeKey(config);
    const selected = treeState?.selected || {};
    return selected.type === type && selected.id === id && selected.scopeKey === scopeKey;
}

async function cachedCall(cacheKey, producer, options = {}) {
    const ttlMs = Number.isFinite(options.ttlMs) ? options.ttlMs : RF_ENDPOINT_CACHE_TTL_MS;
    const shouldClone = options.clone === true;
    const cached = getCachedValue(rfEndpointCache, cacheKey);
    if (cached !== null) return shouldClone ? cloneForCache(cached) : cached;

    if (rfEndpointInFlight.has(cacheKey)) {
        const inFlightValue = await rfEndpointInFlight.get(cacheKey);
        return shouldClone ? cloneForCache(inFlightValue) : inFlightValue;
    }

    const requestPromise = (async () => {
        const value = await producer();
        setCachedValue(rfEndpointCache, cacheKey, value, ttlMs, shouldClone);
        return value;
    })().finally(() => {
        rfEndpointInFlight.delete(cacheKey);
    });

    rfEndpointInFlight.set(cacheKey, requestPromise);
    const result = await requestPromise;
    return shouldClone ? cloneForCache(result) : result;
}

function normalizeYearsForKey(years) {
    return [...new Set((years || []).map(y => String(y).trim()).filter(Boolean))].sort().join(',');
}

function normalizeYearsForArray(years) {
    return normalizeYearsForKey(years).split(',').filter(Boolean);
}

function ensureReleaseFreqTreeState() {
    if (!releaseFreqData.tree || typeof releaseFreqData.tree !== 'object') {
        releaseFreqData.tree = {
            nodes: null,
            expanded: new Set(),
            organizationRows: null,
            organizationConfigKey: null,
            selected: { type: 'org', id: null, name: null, scopeKey: null },
            lastBuildKey: null
        };
    }

    if (!Array.isArray(releaseFreqData.tree.expanded) && !(releaseFreqData.tree.expanded instanceof Set)) {
        releaseFreqData.tree.expanded = new Set();
    } else if (Array.isArray(releaseFreqData.tree.expanded)) {
        releaseFreqData.tree.expanded = new Set(releaseFreqData.tree.expanded);
    }

    if (!releaseFreqData.tree.selected || typeof releaseFreqData.tree.selected !== 'object') {
        releaseFreqData.tree.selected = { type: 'org', id: null, name: null, scopeKey: null };
    }

    if (!releaseFreqData.tree.expanded.has('root')) {
        releaseFreqData.tree.expanded.add('root');
    }

    return releaseFreqData.tree;
}

function scheduleReleaseFreqTreeRender(options = {}) {
    const config = options.config || getReleaseFreqTreeConfigFromInput();
    if (!config) return;

    const treeKey = buildReleaseFreqTreeKey(config);
    const requestId = ++rfTreeRenderRequestId;
    const configSnapshot = { ...config };
    rfTreeRenderTimers.set(treeKey, requestId);

    const runner = async () => {
        if (!isCurrentTreeRenderRequest(treeKey, requestId)) return;

        try {
            await renderReleaseFreqTree({
                ...options,
                config: configSnapshot,
                _treeRenderRequestId: requestId
            });
        } finally {
            if (isCurrentTreeRenderRequest(treeKey, requestId)) {
                rfTreeRenderTimers.delete(treeKey);
            }
        }
    };

    scheduleReleaseFreqTreeTask(
        getTreeActionSchedulerKey('render', treeKey),
        runner,
        { delayMs: RF_TREE_ACTION_DEBOUNCE_MS }
    );
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function resolveReleaseFreqTreePayload(config = {}) {
    const treeBucketKey = buildReleaseFreqTreeBucketKey(config);
    const candidates = [];
    const podId = String(config.podId || '').trim();

    if (releaseFreqData.podsV1 && rfPodsV1TreeScopeKey === treeBucketKey) {
        candidates.push(releaseFreqData.podsV1);
    }

    if (releaseFreqData.podsV1Metrics && rfPodsV1MetricsTreeScopeKey === treeBucketKey) {
        candidates.push(releaseFreqData.podsV1Metrics);
    }

    if (podId && releaseFreqData.podV1ById?.[podId] && rfPodV1ByIdTreeScopeKeys.get(podId) === treeBucketKey) {
        const podPayload = releaseFreqData.podV1ById[podId];
        candidates.push({ pods: [podPayload] });
    }

    return candidates.find((payload) => {
        const rows = getCachedPodRowsFromPayload(payload);
        return Array.isArray(rows) && rows.length > 0;
    }) || null;
}

async function ensureReleaseFreqTreePayloadFromCache(config = {}) {
    if (!shouldRenderReleaseFreqTree()) {
        return null;
    }

    const treeBucketKey = buildReleaseFreqTreeBucketKey(config);
    const existingRows = getCachedPodRowsFromPayload(releaseFreqData.podsV1);
    if (Array.isArray(existingRows) && existingRows.length > 0 && rfPodsV1TreeScopeKey === treeBucketKey) {
        return releaseFreqData.podsV1;
    }

    try {
        const podsPayload = await cachedCall(
            `release-freq-tree-payload:${treeBucketKey}`,
            () => fetchPodsV1(config),
            { clone: true }
        );

        if (Array.isArray(podsPayload)) {
            releaseFreqData.podsV1 = podsPayload;
            rfPodsV1TreeScopeKey = treeBucketKey;
            return podsPayload;
        }
    } catch (error) {
        console.warn('[ReleaseFreq] Tree payload prefetch failed:', error);
    }

    return null;
}

function getReleaseFreqTreeNode(rootNode, nodeId) {
    if (!rootNode || !nodeId) return null;
    if (rootNode.id === nodeId) return rootNode;

    const stack = [];
    if (Array.isArray(rootNode.children)) stack.push(...rootNode.children);
    if (Array.isArray(rootNode.pods)) stack.push(...rootNode.pods);

    while (stack.length) {
        const node = stack.pop();
        if (node.id === nodeId) return node;
        if (Array.isArray(node.children)) stack.push(...node.children);
        if (Array.isArray(node.pods)) stack.push(...node.pods);
    }

    return null;
}

function getCachedPodRowsFromPayload(payload) {
    if (!payload || typeof payload !== 'object') return [];
    if (rfTreePayloadRowsCache.has(payload)) {
        return rfTreePayloadRowsCache.get(payload) || [];
    }
    const rows = extractPodRowsFromPayload(payload);
    const normalizedRows = Array.isArray(rows) ? rows : [];
    rfTreePayloadRowsCache.set(payload, normalizedRows);
    return normalizedRows;
}

function updateReleaseFreqTreeStatus(message, type = 'info') {
    const status = document.getElementById('rfTreeStatus');
    if (!status) return;
    status.textContent = message;
    status.dataset.type = type;
}

function renderReleaseFreqTreeNodes(rootNode, config) {
    const state = ensureReleaseFreqTreeState();
    const expandedSet = state.expanded;
    const contextScopeKey = getTreeSelectionScopeKey(config);

    const renderPodNode = (podNode) => {
        const hasMembers = Boolean(podNode.hasMembers);
        const canExpand = hasMembers;
        const expanded = expandedSet.has(podNode.id);
        const isSelected = state.selected.type === 'pod'
            && state.selected.id === podNode.podId
            && state.selected.scopeKey === contextScopeKey;
        const hasChildren = canExpand && Array.isArray(podNode.children) && podNode.children.length > 0;
        const personCount = hasChildren ? podNode.children.length : 0;
        const toggleBtn = canExpand
            ? `<button type=\"button\" class=\"rf-tree-toggle ${expanded ? 'expanded' : ''}\" data-rf-tree-action=\"toggle\" data-node-id=\"${podNode.id}\" aria-label=\"${expanded ? 'Collapse' : 'Expand'} pod ${escapeHtml(podNode.label)}\">${expanded ? '−' : '+'}</button>`
            : '<span class=\"rf-tree-toggle-placeholder\"></span>';

        const personBadge = hasMembers
            ? `<span class=\"rf-tree-person-count\">${hasChildren ? personCount : '?'} person${personCount === 1 ? '' : 's'}</span>`
            : '';

        const personItems = (canExpand && expanded && hasChildren)
            ? `<ul class=\"rf-tree-person-list\">${podNode.children.map(personNode => {
                const personSelected = state.selected.type === 'person'
                    && state.selected.scopeKey === contextScopeKey
                    && (state.selected.id === personNode.psid || state.selected.nodeId === personNode.id);
                const personClass = `rf-tree-person ${personSelected ? 'selected' : ''}`;
                return `<li><button type=\"button\" class=\"${personClass}\" data-rf-tree-action=\"select\" data-node-id=\"${personNode.id}\" data-node-type=\"person\">${escapeHtml(personNode.label)}</button></li>`;
            }).join('')}</ul>`
            : '';

        return `<li><div class=\"rf-tree-node ${isSelected ? 'selected' : ''}\">`
            + `${toggleBtn}`
            + `<button type=\"button\" class=\"rf-tree-item rf-tree-pod\" data-rf-tree-action=\"select\" data-node-id=\"${podNode.id}\" data-node-type=\"pod\">${escapeHtml(podNode.label)}</button>`
            + `${personBadge}`
            + `</div>${personItems}</li>`;
    };

    const renderOrgNode = (orgNode) => {
        const expanded = expandedSet.has(orgNode.id);
        const hasChildren = (Array.isArray(orgNode.children) && orgNode.children.length > 0)
            || (Array.isArray(orgNode.pods) && orgNode.pods.length > 0);
        const canExpand = hasChildren;
        const toggleBtn = canExpand
            ? `<button type=\"button\" class=\"rf-tree-toggle ${expanded ? 'expanded' : ''}\" data-rf-tree-action=\"toggle\" data-node-id=\"${orgNode.id}\" aria-label=\"${expanded ? 'Collapse' : 'Expand'} ${escapeHtml(orgNode.label)}\">${expanded ? '−' : '+'}</button>`
            : '<span class=\"rf-tree-toggle-placeholder\"></span>';
        const isSelected = state.selected.type === 'org'
            && !state.selected.id
            && state.selected.scopeKey === contextScopeKey;
        const childNodes = hasChildren && expanded
            ? `<ul class=\"rf-tree-children\">${[
                ...orgNode.children.map(renderOrgNode),
                ...orgNode.pods.map(renderPodNode)
            ].join('')}</ul>`
            : '';
        return `<li><div class=\"rf-tree-node ${isSelected ? 'selected' : ''}\">`
            + `${toggleBtn}`
            + `<button type=\"button\" class=\"rf-tree-item rf-tree-org\" data-rf-tree-action=\"select\" data-node-id=\"${orgNode.id}\" data-node-type=\"org\">${escapeHtml(orgNode.label)}</button>`
            + '</div>'
            + `${childNodes}</li>`;
    };

    return `<ul class=\"rf-tree-root\">${renderOrgNode(rootNode)}</ul>`;
}

async function ensureReleaseFreqTreeNodesFromConfig(config, options = {}) {
    const treeState = ensureReleaseFreqTreeState();
    const treeKey = buildReleaseFreqTreeKey(config);
    const forceRefresh = options.forceRefresh === true;
    const includePersons = config?.includePersons === true || options.includePersons === true;
    const enablePersonExpansion = options.enablePersonExpansion !== false;
    const treeBucketKey = buildReleaseFreqTreeBucketKey(config);
    const hasScopeCachedTreePayload = rfPodsV1TreeScopeKey === treeBucketKey && Array.isArray(releaseFreqData.podsV1);

    if (!forceRefresh && treeState.nodes && treeState.lastBuildKey === treeKey) {
        return treeState.nodes;
    }

    if (rfTreeBuildInFlight.has(treeKey)) {
        return rfTreeBuildInFlight.get(treeKey);
    }

const loader = (async () => {
        let podsPayload = resolveReleaseFreqTreePayload(config);
        const cachedPodsRows = getCachedPodRowsFromPayload(podsPayload);
        if (!cachedPodsRows.length && !hasScopeCachedTreePayload) {
            podsPayload = await cachedCall(
                `release-freq-tree-payload:${treeBucketKey}`,
                () => fetchPodsV1(config),
                { clone: true }
            );
            if (Array.isArray(podsPayload)) {
                releaseFreqData.podsV1 = podsPayload;
            } else {
                releaseFreqData.podsV1 = podsPayload || null;
            }
            rfPodsV1TreeScopeKey = treeBucketKey;
        }

        const pods = getCachedPodRowsFromPayload(podsPayload);
        if (!pods.length) {
            throw new Error('No pod hierarchy returned for this scope.');
        }

        const builtTree = buildReleaseFreqTreeNodesFromPods(podsPayload, {
            rootLabel: config.orgName || 'Organization',
            includePersons,
            enablePersonExpansion
        });
        if (treeState.expanded.size === 1 && builtTree.children && builtTree.children.length > 0) {
            treeState.expanded.add(builtTree.children[0].id);
        }
        treeState.nodes = builtTree;
        treeState.lastBuildKey = treeKey;
        return builtTree;
    })();

    rfTreeBuildInFlight.set(treeKey, loader);
    try {
        return await loader;
    } finally {
        rfTreeBuildInFlight.delete(treeKey);
    }
}

async function renderReleaseFreqTree(options = {}) {
    initReleaseFreqTreeEvents();
    const treeState = ensureReleaseFreqTreeState();
    const requestId = options?._treeRenderRequestId;
    const config = options.config || (getReleaseFreqTreeConfigFromInput ? getReleaseFreqTreeConfigFromInput() : getReleaseFreqConfigFromInputs());
    const container = document.getElementById('rfTreeContainer');
    if (!shouldRenderReleaseFreqTree()) return;
    if (!container) return;
    if (!config) return;
    const treeKey = buildReleaseFreqTreeKey(config);
    if (requestId && !isCurrentTreeRenderRequest(treeKey, requestId)) return;

    const forceRefresh = options.forceRefresh === true;

    if (requestId && !isCurrentTreeRenderRequest(treeKey, requestId)) return;
    const nodesPayload = resolveReleaseFreqTreePayload(config);
    const nodesPayloadRows = getCachedPodRowsFromPayload(nodesPayload);
    if (!nodesPayloadRows.length && !forceRefresh) {
        updateReleaseFreqTreeStatus('Loading pod hierarchy from /pods/v1...', 'info');
        container.innerHTML = '<div class="rf-tree-empty">Loading pod hierarchy...</div>';
    } else {
        updateReleaseFreqTreeStatus('Building hierarchy...', 'info');
    }
    try {
        if (requestId && !isCurrentTreeRenderRequest(treeKey, requestId)) return;
        const treeRoot = await ensureReleaseFreqTreeNodesFromConfig(config, { forceRefresh });
        if (requestId && !isCurrentTreeRenderRequest(treeKey, requestId)) return;

        container.innerHTML = renderReleaseFreqTreeNodes(treeRoot, config);
        if (!treeRoot) {
            container.innerHTML = '<div class=\"rf-tree-empty\">No pods found for this scope.</div>';
            updateReleaseFreqTreeStatus('No pods found for this scope.', 'warning');
            return;
        }
        if (requestId && !isCurrentTreeRenderRequest(treeKey, requestId)) return;
        const resolvedPayloadRows = getCachedPodRowsFromPayload(resolveReleaseFreqTreePayload(config));
        updateReleaseFreqTreeStatus(`Loaded ${resolvedPayloadRows.length || 0} pods.`, 'success');
    } catch (err) {
        console.warn('[ReleaseFreq] Failed to render tree:', err);
        if (requestId && !isCurrentTreeRenderRequest(treeKey, requestId)) return;
        container.innerHTML = '<div class=\"rf-tree-empty\">Failed to load hierarchy.</div>';
        updateReleaseFreqTreeStatus('Failed to load hierarchy.', 'error');
    }
}

async function loadReleaseFreqPodMembers(podNode) {
    if (!podNode || podNode.type !== 'pod') return [];
    const podId = podNode.podId;
    if (!podId) return [];
    if (podNode.membersLoaded && Array.isArray(podNode.children)) return podNode.children;
    if (podNode.membersLoading) return [];

    const inFlightKey = `pod-members:${podId}`;
    if (rfTreePersonInFlight.has(inFlightKey)) {
        return rfTreePersonInFlight.get(inFlightKey);
    }

    podNode.membersLoading = true;
    const request = (async () => {
        try {
            const members = await fetchReleaseFreqPodMembersById(podId);
            const rows = getPersonNodesFromPod(podId, members.payload || members);
            if (!Array.isArray(rows)) return [];
            podNode.children = rows;
            podNode.membersLoaded = true;
            podNode.membersLoading = false;
            return rows;
        } catch (err) {
            podNode.membersLoading = false;
            throw err;
        }
    })();

    rfTreePersonInFlight.set(inFlightKey, request);
    try {
        return await request;
    } finally {
        rfTreePersonInFlight.delete(inFlightKey);
    }
}

function parseNodeTypeFromId(nodeId) {
    if (!nodeId) return '';
    if (nodeId.startsWith('person:')) return 'person';
    if (nodeId.startsWith('pod:')) return 'pod';
    return nodeId === 'root' ? 'org' : '';
}

async function applyReleaseFreqTreeSelection(nodeId, nodeType) {
    const selectionVersion = ++rfTreeSelectionSequence;
    const config = getReleaseFreqConfigFromInputs();
    const scopeKey = getTreeSelectionScopeKey(config);
    const treeBucketKey = buildReleaseFreqTreeBucketKey(config);
    const treeState = ensureReleaseFreqTreeState();
    const rootNode = treeState.nodes;
    if (!rootNode) return;

    const node = getReleaseFreqTreeNode(rootNode, nodeId);
    if (!node) {
        throw new Error('Selected node not found');
    }

    if (node.type === 'pod' || nodeType === 'pod') {
        const podNode = node.type === 'pod' ? node : null;
        const podId = podNode?.podId || String(nodeId).replace(/^pod:/, '');
        if (!podId) throw new Error('Invalid pod id');
        if (isSameSelection(treeState, 'pod', podId, config)) return;

        const selectionKey = `scope:pod:${podId}:${scopeKey}`;
        if (rfTreeSelectionInFlight.has(selectionKey)) {
            await rfTreeSelectionInFlight.get(selectionKey);
            return;
        }

        const action = async () => {
            let podPayload = getCachedPodV1PayloadForScope(podId, treeBucketKey);
            if (!podPayload) {
                try {
                    const podRows = await fetchReleaseFreqPodById(podId, { years: config.years });
                    podPayload = podRows.payload;
                } catch (err) {
                    if (selectionVersion !== rfTreeSelectionSequence) return;
                    const podRows = await fetchReleaseFreqPodChangesById(podId, {
                        years: config.years
                    });
                    if (selectionVersion !== rfTreeSelectionSequence) return;
                    const changesRows = normalizeReleaseFrequencyRows(podRows.changes);
                    if (changesRows && changesRows.length) {
                        if (selectionVersion !== rfTreeSelectionSequence) return;
                        treeState.selected = {
                            type: 'pod',
                            id: podId,
                            name: node.label || `Pod ${podId}`,
                            scopeKey
                        };
                        updateReleaseFreqView(changesRows, {
                            ...config,
                            scopeType: 'pod',
                            scopeId: podId,
                            scopeName: node.label || `Pod ${podId}`
                        });
                        return;
                    }
                    throw err;
                }
            }

            if (podPayload) {
                const rows = normalizePodsV1MetricsPayload(podPayload, config.years);
                if (rows.length) {
                    if (selectionVersion !== rfTreeSelectionSequence) return;
                    treeState.selected = {
                        type: 'pod',
                        id: podId,
                        name: node.label || `Pod ${podId}`,
                        scopeKey
                    };
                    updateReleaseFreqView(rows, {
                        ...config,
                        scopeType: 'pod',
                        scopeId: podId,
                        scopeName: node.label || `Pod ${podId}`
                    });
                    return;
                }
            }

            throw new Error('No pod RF rows available');
        };

        rfTreeSelectionInFlight.set(selectionKey, action());
        try {
            return await rfTreeSelectionInFlight.get(selectionKey);
        } finally {
            rfTreeSelectionInFlight.delete(selectionKey);
        }
    }

    if (node.type === 'person' || nodeType === 'person') {
        const personId = normalizePersonIdentifier(node?.psid || parsePersonIdentifierFromNodeId(nodeId), node?.label);
        if (!personId) throw new Error('Person PSID not found');
        const personName = node.label || 'Person';

        if (isSameSelection(treeState, 'person', personId, config)) return;
        const selectionKey = `scope:person:${personId}:${scopeKey}`;
        if (rfTreeSelectionInFlight.has(selectionKey)) {
            await rfTreeSelectionInFlight.get(selectionKey);
            return;
        }

        const action = (async () => {
            const personCacheKey = buildPersonScopeKey(personId, config);
            let rows = getCachedPersonRows(personCacheKey);
            if (!rows) {
                const yearly = await fetchYearlyChanges({
                    ...config,
                    assignedToPsid: personId
                });
                if (selectionVersion !== rfTreeSelectionSequence) return;
                rows = processChangesToMonthly(yearly, config.okrTarget || 306.9).map(row => ({
                    ...row,
                    scopeType: 'person',
                    scopeId: personId
                }));
                if (!rows.length) {
                    throw new Error('No person RF rows available');
                }
                setCachedPersonRows(personCacheKey, rows);
            }

            if (selectionVersion !== rfTreeSelectionSequence) return;
            treeState.selected = {
                type: 'person',
                id: personId,
                nodeId: node.id,
                name: personName,
                scopeKey
            };
            updateReleaseFreqView(rows, {
                ...config,
                scopeType: 'person',
                scopeId: personId,
                scopeName: personName,
                scopePodId: node.podId || node.parentPodId || ''
            });
            return;
        })();

        rfTreeSelectionInFlight.set(selectionKey, action);
        try {
            return await rfTreeSelectionInFlight.get(selectionKey);
        } finally {
            rfTreeSelectionInFlight.delete(selectionKey);
        }
    }

    if (node.type === 'org' || nodeId === 'root') {
        const orgRows = treeState.organizationRows && treeState.organizationRows.length > 0
            ? treeState.organizationRows
            : releaseFreqData.months;
        if (!orgRows || !orgRows.length) {
            throw new Error('Organization rows are not loaded yet');
        }
        if (isSameSelection(treeState, 'org', null, config)) return;

        treeState.selected = { type: 'org', id: null, name: null, scopeKey };
        if (selectionVersion !== rfTreeSelectionSequence) return;
        updateReleaseFreqView(orgRows, {
            ...config,
            scopeType: 'org',
            scopeId: null,
            scopeName: config.orgName || 'Organization'
        });
    }
}

function handleReleaseFreqTreeClick(event) {
    const container = event.currentTarget;
    const target = event.target?.closest('[data-rf-tree-action]');
    if (!target || !(container instanceof Element)) return;

    const action = target.dataset.rfTreeAction;
    const nodeId = target.dataset.nodeId;
    const explicitType = target.dataset.nodeType || '';
    if (!nodeId) return;
    const treeState = ensureReleaseFreqTreeState();

    if (action === 'toggle') {
        event.preventDefault();
        const actionKey = getTreeActionSchedulerKey('toggle', nodeId);
        scheduleReleaseFreqTreeTask(actionKey, async () => {
            const latestTreeState = ensureReleaseFreqTreeState();
            const latestRoot = latestTreeState.nodes;
            const latestNode = latestRoot ? getReleaseFreqTreeNode(latestRoot, nodeId) : null;
            if (!latestNode) return;

            if (!latestTreeState.expanded.has(latestNode.id)) {
                latestTreeState.expanded.add(latestNode.id);
                if (latestNode.type === 'pod') {
                    const loaded = await loadReleaseFreqPodMembers(latestNode);
                    if (loaded && loaded.length === 0 && !latestNode.membersLoaded) {
                        latestNode.hasMembers = false;
                    }
                }
            } else {
                latestTreeState.expanded.delete(latestNode.id);
            }
            const treeConfig = getReleaseFreqTreeConfigFromInput();
            scheduleReleaseFreqTreeRender({
                config: treeConfig || getReleaseFreqConfigFromInputs(),
                preserve: true
            });
        }, {
            delayMs: RF_TREE_ACTION_DEBOUNCE_MS,
            onError: (error) => {
                console.warn('[ReleaseFreq] Failed to toggle tree node:', error);
                showToast('Could not expand/collapse tree node', 'error');
            }
        });
        return;
    }

    if (action === 'select') {
        event.preventDefault();
        const type = explicitType || parseNodeTypeFromId(nodeId);
        if (type === 'pod') {
            const actionKey = getTreeActionSchedulerKey('select', `pod:${nodeId}`);
            scheduleReleaseFreqTreeTask(actionKey, () => applyReleaseFreqTreeSelection(nodeId, 'pod'), {
                delayMs: RF_TREE_ACTION_DEBOUNCE_MS,
                onError: (error) => {
                    console.warn('[ReleaseFreq] Failed to apply pod scope:', error);
                    showToast('Could not load selected pod data', 'error');
                }
            });
            return;
        }

        if (type === 'person') {
            const actionKey = getTreeActionSchedulerKey('select', `person:${nodeId}`);
            scheduleReleaseFreqTreeTask(actionKey, () => applyReleaseFreqTreeSelection(nodeId, 'person'), {
                delayMs: RF_TREE_ACTION_DEBOUNCE_MS,
                onError: (error) => {
                    console.warn('[ReleaseFreq] Failed to apply person scope:', error);
                    showToast('Could not load selected person data', 'error');
                }
            });
            return;
        }

        if (type === 'org') {
            const actionKey = getTreeActionSchedulerKey('select', 'org:root');
            scheduleReleaseFreqTreeTask(actionKey, () => applyReleaseFreqTreeSelection('root', 'org'), {
                delayMs: RF_TREE_ACTION_DEBOUNCE_MS,
                onError: (error) => {
                    console.warn('[ReleaseFreq] Failed to reset organization scope:', error);
                    const rows = releaseFreqData.months || treeState.organizationRows;
                    if (rows && rows.length) {
                        try {
                            const fallbackConfig = getReleaseFreqConfigFromInputs();
                            updateReleaseFreqView(rows, {
                                ...fallbackConfig,
                                scopeType: 'org',
                                scopeId: null,
                                scopeName: fallbackConfig.orgName || 'Organization'
                            });
                        } catch (fallbackErr) {
                            console.warn('[ReleaseFreq] Failed to restore organization scope from inputs:', fallbackErr);
                        }
                    }
                }
            });
        }
    }
}

function initReleaseFreqTreeEvents() {
    const container = document.getElementById('rfTreeContainer');
    if (!container) return;

    if (rfTreeEventsBound && rfTreeEventsContainer && rfTreeEventsContainer !== container) {
        rfTreeEventsContainer.removeEventListener('click', handleReleaseFreqTreeClick);
        rfTreeEventsBound = false;
    }

    if (rfTreeEventsBound) return;

    container.addEventListener('click', handleReleaseFreqTreeClick);
    rfTreeEventsBound = true;
    rfTreeEventsContainer = container;
}

function getReleaseFreqTreeConfigFromInput() {
    let config;
    try {
        config = getReleaseFreqConfigFromInputs();
    } catch (_err) {
        config = releaseFreqData.config || {};
    }

    return {
        ...config,
        rootLabel: 'Organization',
        includePersons: true
    };
}

function getReleaseFreqConfigFromInputs() {
    const buCode = document.getElementById('rfBUCode')?.value?.trim() || 'RTN21231';
    const buName = document.getElementById('rfBUName')?.value?.trim() || '';
    const orgLevel = document.getElementById('rfOrgLevel')?.value || '2';
    const orgName = document.getElementById('rfOrgName')?.value?.trim() || 'CIB Technology';
    const okrTarget = parseFloat(document.getElementById('rfOKRTarget')?.value) || 306.9;
    const years = Array.from(document.querySelectorAll('.rf-year-chips input[type=\"checkbox\"]:checked'))
        .map((cb) => String(cb.value || '').trim())
        .filter(Boolean);
    const normalizedYears = normalizeYearsForKey(years).split(',').filter(Boolean);
    const podId = document.getElementById('rfPodId')?.value?.trim() || '';

    if (years.length === 0) {
        throw new Error('Please select at least one year');
    }

    return {
        buCode,
        buName,
        orgLevel,
        orgName,
        okrTarget,
        years: normalizedYears,
        podId
    };
}

function shouldRenderReleaseFreqTree() {
    return typeof document !== 'undefined'
        && !!document.getElementById('rfTreeContainer');
}

function shouldPrefetchTreePayload() {
    return shouldRenderReleaseFreqTree();
}

function buildReleaseFreqRowsFingerprint(rows = []) {
    if (!Array.isArray(rows) || rows.length === 0) {
        return '';
    }

    return rows
        .map((row) => `${row.year || ''}:${row.monthIdx || ''}:${row.rf ?? ''}:${row.releases ?? ''}:${row.headcount ?? ''}:${row.ytdRF ?? ''}`)
        .join('|');
}

function getReleaseFreqViewScopeSignature(config = {}, treeContext = {}) {
    const okrTarget = Number(config.okrTarget) || 306.9;
    const buCode = String(config.buCode || '').trim();
    const buName = String(config.buName || '').trim();
    const orgLevel = String(config.orgLevel || '').trim();
    const orgName = String(config.orgName || '').trim();
    const scopeType = treeContext.type || 'org';
    const scopeId = treeContext.id || '';
    const scopeName = treeContext.name || '';

    return `${scopeType}|${scopeId}|${scopeName}|okr:${okrTarget}|bu:${buCode}|buName:${buName}|org:${orgName}|orgLevel:${orgLevel}`;
}

function shouldSkipReleaseFreqViewUpdate(rows = [], config = {}, treeContext = {}) {
    const rowsFingerprint = buildReleaseFreqRowsFingerprint(rows);
    const scopeSignature = getReleaseFreqViewScopeSignature(config, treeContext);
    const yearsSignature = normalizeYearsForKey(config.years || []);
    const okrTarget = Number(config.okrTarget) || 306.9;

    if (!rfLastReleaseFreqViewState) {
        return {
            skip: false,
            rowsFingerprint,
            scopeSignature,
            yearsSignature,
            okrTarget
        };
    }

    const skip = rfLastReleaseFreqViewState.rowsFingerprint === rowsFingerprint
        && rfLastReleaseFreqViewState.scopeSignature === scopeSignature
        && rfLastReleaseFreqViewState.yearsSignature === yearsSignature
        && rfLastReleaseFreqViewState.okrTarget === okrTarget;

    return {
        skip,
        rowsFingerprint,
        scopeSignature,
        yearsSignature,
        okrTarget
    };
}

function getReleaseFreqViewConfig() {
    return releaseFreqData.config || {};
}

function buildReleaseFreqLoadKey(config) {
    return [
        `bu:${config.buCode || ''}`,
        `buName:${config.buName || ''}`,
        `level:${config.orgLevel || ''}`,
        `org:${config.orgName || ''}`,
        `pod:${config.podId || ''}`,
        `podMode:${config.podMode || ''}`,
        `years:${normalizeYearsForKey(config.years)}`
    ].join('|');
}

function buildReleaseFreqTreeKey(config) {
    return [
        `bu:${config.buCode || ''}`,
        `buName:${config.buName || ''}`,
        `level:${config.orgLevel || ''}`,
        `org:${config.orgName || ''}`
    ].join('|') + ':tree';
}

function buildReleaseFreqTreeBucketKey(config = {}) {
    const context = buildReleaseFreqTreeContextFromConfig(config);
    return [
        `bu:${context.buCode || ''}`,
        `buName:${context.buName || ''}`,
        `level:${context.orgLevel || ''}`,
        `org:${context.orgName || ''}`
    ].join('|') + ':tree-bucket';
}

function buildReleaseFreqTreeContextFromConfig(config = {}) {
    const currentConfig = getReleaseFreqViewConfig();
    return {
        buCode: config.buCode ?? currentConfig.buCode ?? '',
        buName: config.buName ?? currentConfig.buName ?? '',
        orgLevel: config.orgLevel ?? currentConfig.orgLevel ?? '2',
        orgName: config.orgName ?? currentConfig.orgName ?? '',
        years: Array.isArray(config.years)
            ? config.years
            : Array.isArray(currentConfig.years)
                ? currentConfig.years
                : []
    };
}

function buildReleaseFreqTreeScopeKey(config = {}) {
    return buildReleaseFreqTreeBucketKey(config);
}

function buildPersonScopeKey(psid, config = {}) {
    return `person:${psid}:${buildReleaseFreqTreeScopeKey(config)}`;
}

function normalizeTextValue(value) {
    if (value === null || value === undefined) return '';
    const text = String(value).trim();
    return text;
}

function isPodLikeRow(candidate) {
    if (!candidate || typeof candidate !== 'object') return false;
    return !!(
        candidate.podId ||
        candidate.pod_id ||
        candidate.id ||
        candidate.podName ||
        candidate.metrics ||
        candidate.organisation ||
        candidate.organization ||
        candidate.organizationData ||
        candidate.organisationData
    );
}

function extractPodRowsFromPayload(payload, visited = new Set()) {
    if (Array.isArray(payload)) {
        return payload;
    }
    if (!payload || typeof payload !== 'object') {
        return [];
    }

    const keys = ['pods', 'rows', 'items', 'results', 'content', 'data', 'records', 'podRows', 'podList', 'payload', 'itemsByOrg'];
    for (const key of keys) {
        const candidate = payload[key];
        if (Array.isArray(candidate) && (candidate.length === 0 || candidate.some(item => isPodLikeRow(item)))) {
            return candidate;
        }
    }

    if (visited.has(payload)) {
        return [];
    }
    visited.add(payload);

    for (const [key, value] of Object.entries(payload)) {
        if (typeof key !== 'string') continue;
        if (!value || typeof value !== 'object') continue;

        const nested = extractPodRowsFromPayload(value, visited);
        if (Array.isArray(nested) && nested.length > 0 && nested.every(item => isPodLikeRow(item))) {
            return nested;
        }
    }

    return [];
}

function parseOrgPathValue(value) {
    return normalizeTextValue(value);
}

function collectOrganizationalLevels(container) {
    const levels = [];
    if (!container || typeof container !== 'object') return levels;
    const explicitLevelsByLevel = new Map();

    for (let level = 2; level <= 5; level++) {
        const keyVariants = [
            `level${level}`,
            `level_${level}`,
            `level-${level}`,
            `organisationLevel${level}`,
            `organizationLevel${level}`,
            `organisation_level${level}`,
            `organization_level${level}`
        ];

        const value = extractTextValue(...keyVariants.map((key) => container[key]));
        if (value) {
            explicitLevelsByLevel.set(level, value);
            continue;
        }
    }

    const entries = Object.entries(container);
    for (const [entryKey, entryValue] of entries) {
        const matches = String(entryKey || '').match(/(?:^|_|\-)(\d+)$/);
        if (!matches) continue;
        const level = Number(matches[1]);
        if (!Number.isInteger(level) || level < 2 || level > 5) continue;
        const normalizedValue = extractTextValue(
            typeof entryValue === 'string' || typeof entryValue === 'number'
                ? entryValue
                : typeof entryValue?.value === 'string' || typeof entryValue?.value === 'number'
                    ? entryValue.value
                    : ''
        );
        if (normalizedValue) {
            explicitLevelsByLevel.set(level, normalizedValue);
        }
    }

    for (let level = 2; level <= 5; level++) {
        const value = explicitLevelsByLevel.get(level);
        if (value) {
            levels.push(value);
        }
    }

    return levels;
}

function extractTextValue(...candidates) {
    for (const candidate of candidates) {
        const value = normalizeTextValue(candidate);
        if (value) return value;
    }
    return '';
}

function getPodIdFromPayload(pod) {
    return extractTextValue(pod?.podId, pod?.pod_id, pod?.id, pod?.podIdentifier, pod?.identifier, pod?.name);
}

function getPodNameFromPayload(pod) {
    return extractTextValue(pod?.podName, pod?.name, pod?.title, pod?.displayName, getPodIdFromPayload(pod), 'Pod');
}

function getPersonId(member) {
    return extractTextValue(member?.psid, member?.personId, member?.userId, member?.id);
}

function getPersonName(member) {
    return extractTextValue(member?.name, member?.displayName, member?.userName, member?.username, member?.fullName, getPersonId(member), 'Unknown person');
}

function getPersonRole(member) {
    return extractTextValue(
        member?.role,
        member?.jobRole,
        member?.position,
        member?.title,
        member?.jobTitle,
        member?.designation,
        member?.function,
        member?.teamRole,
        member?.grade,
        member?.level
    );
}

function classifyMemberCoding(member) {
    const role = normalizeTextValue(getPersonRole(member)).toLowerCase();
    const title = normalizeTextValue(member?.title || member?.jobTitle || member?.designation).toLowerCase();
    const text = `${role} ${title}`.trim();

    const hasCodingHint = RF_CODING_ROLE_HINTS.some((hint) => text.includes(hint));
    const hasNonCodingHint = RF_NON_CODING_ROLE_HINTS.some((hint) => text.includes(hint));
    if (hasCodingHint && !hasNonCodingHint) return 'coding';
    if (hasNonCodingHint && !hasCodingHint) return 'non-coding';

    const commits = Number(member?.commits ?? member?.commitCount ?? member?.numberOfCommits);
    const changes = Number(member?.changes ?? member?.changesCount ?? member?.releaseCount ?? member?.releases);
    if ((Number.isFinite(commits) && commits > 0) || (Number.isFinite(changes) && changes > 0)) {
        return 'coding';
    }

    return hasCodingHint ? 'coding' : hasNonCodingHint ? 'non-coding' : 'unknown';
}

function getMemberKeyForDedupe(member) {
    const personId = normalizePersonIdentifier(getPersonId(member), getPersonName(member));
    return personId || normalizeTextValue(getPersonName(member)) || '';
}

function getPodOrgPath(pod) {
    const orgContainers = [
        pod?.organisation,
        pod?.organization,
        pod?.organizationData,
        pod?.organisationData,
        pod?.org,
        pod?.orgData,
        pod
    ].filter(Boolean);

    const explicitPaths = [
        pod?.path,
        pod?.orgPath,
        pod?.organisationPath,
        pod?.organizationPath
    ];

    for (const pathValue of explicitPaths) {
        const parsed = parseOrgPathValue(pathValue);
        if (parsed) {
            const splitBy = parsed.split(/\s*\/\s*|\s*>\s*|\s*\|\s*/);
            const explicitPath = splitBy.map(normalizeTextValue).filter(Boolean);
            if (explicitPath.length > 0) {
                return explicitPath;
            }
        }
    }

    const path = [];
    for (const org of orgContainers) {
        for (const value of collectOrganizationalLevels(org)) {
            if (!path.includes(value)) {
                path.push(value);
            }
            if (path.length >= 4) break;
        }
    }

    if (!path.length) {
        return ['Unassigned'];
    }

    return path;
}

function buildTreeNodeId(parentId, level, value) {
    const prefix = parentId === 'root' ? 'root' : parentId;
    return `${prefix}::${level}:${encodeURIComponent(normalizeTextValue(value) || `level-${level}`)}`;
}

function buildPreferredAuthOrder(authCandidates) {
    if (!rfPreferredAuthorization) return authCandidates;
    return [
        rfPreferredAuthorization,
        ...authCandidates.filter(candidate => candidate !== rfPreferredAuthorization)
    ];
}

function buildHEETHeaders(authorization = null) {
    const headers = {
        'accept': 'text/plain',
        'application-name': HEET_APP_NAME
    };
    if (authorization) headers.authorization = authorization;
    return headers;
}

function normalizeFetchResponse(response) {
    if (response && typeof response.status === 'number') {
        return response;
    }
    return {
        ok: false,
        status: 0,
        statusText: 'Invalid fetch response',
        json: async () => ({}),
        text: async () => ''
    };
}

function isUnauthorizedResponse(response) {
    const status = Number(response?.status);
    return status === 401 || status === 403;
}

function getFetchEndpointPath(url) {
    try {
        return new URL(String(url)).pathname;
    } catch (_err) {
        return String(url).split('?')[0].trim();
    }
}

async function queuedFetchWithRetry(url, options = {}) {
    return rfRequestQueue.add(() => fetchWithRetry(url, options));
}

// ═══════════════════════════════════════════════════════════════════════════
// API FETCHING - HEET Changes v1
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Fetch changes from HEET API for a given date range and org hierarchy
 * @param {Object} params - Query parameters
 * @param {string} params.businessUnitId - BU RTN code (e.g. "RTN07438")
 * @param {string} [params.businessUnitName] - BU name (e.g. "GPSTech RTP")
 * @param {string} [params.level2] - Org level 2 (e.g. "CIB Technology")
 * @param {string} [params.level3] - Org level 3
 * @param {string} [params.level4] - Org level 4
 * @param {string} [params.level5] - Org level 5
 * @param {string} params.afterDateTime - ISO datetime start (required)
 * @param {string} params.beforeDateTime - ISO datetime end
 * @returns {Promise<Array>} Array of change objects
 */
async function fetchChanges(params, options = {}) {
    const url = new URL(`${HEET_API_BASE}/changes/v1`);
    const fields = Array.isArray(options.fields) && options.fields.length > 0
        ? options.fields
        : RF_DEFAULT_CHANGE_FIELDS;

    // Build query string
    Object.entries(params).forEach(([key, value]) => {
        if (Array.isArray(value)) {
            value.forEach(item => {
                if (item !== undefined && item !== null && item !== '') {
                    url.searchParams.append(key, item);
                }
            });
            return;
        }
        if (value !== undefined && value !== null && value !== '') {
            url.searchParams.append(key, value);
        }
    });
    for (const field of fields) {
        if (field) url.searchParams.append('fields', field);
    }

    const response = await fetchHEETWithAuth(url.toString());

    if (!response.ok) {
        throw new Error(`HEET API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
}

async function fetchChangeById(changeId) {
    if (!changeId || typeof changeId !== 'string') {
        throw new Error('changeId is required');
    }

    const url = `${HEET_API_BASE}/changes/v1/${encodeURIComponent(changeId)}`;
    const response = await fetchHEETWithAuth(url);
    if (!response.ok) {
        throw new Error(`HEET change detail API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
}

function normalizeConfiguredAuthValue(value) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    const placeholder = trimmed.toUpperCase();
    if (placeholder === 'PEGA_TU_TOKEN_AQUI' || placeholder === 'PEGA_TU_AUTORIZACION_AQUI') {
        return null;
    }
    return trimmed;
}

function getRuntimeAuthorizationFromStorage() {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const keys = ['heet_api_authorization', 'HEET_API_AUTHORIZATION'];
    for (const key of keys) {
        const value = normalizeConfiguredAuthValue(window.localStorage.getItem(key));
        if (value) return value;
    }
    return null;
}

function getHEETAuthorizationCandidates() {
    const candidates = [];
    const token = normalizeConfiguredAuthValue(HEET_API_TOKEN);
    const explicitAuthorization = normalizeConfiguredAuthValue(HEET_API_AUTHORIZATION);
    const runtimeAuthorization = getRuntimeAuthorizationFromStorage();

    if (token) {
        if (token.toLowerCase().startsWith('bearer ')) {
            candidates.push(token);
        } else {
            candidates.push(`Bearer ${token}`);
            candidates.push(token);
        }
    }
    if (explicitAuthorization) {
        candidates.push(explicitAuthorization);
    }
    if (runtimeAuthorization) {
        candidates.push(runtimeAuthorization);
    }

    return [...new Set(candidates)];
}

async function fetchHEETWithAuth(url) {
    const authCandidates = buildPreferredAuthOrder(getHEETAuthorizationCandidates());
    const endpointPath = getFetchEndpointPath(url);
    let response = null;
    let authAttempts = 0;
    if (isNoAuthEndpointCached(endpointPath)) {
        const endpointWithoutAuth = normalizeFetchResponse(await queuedFetchWithRetry(url, { headers: buildHEETHeaders() }));
        if (!isUnauthorizedResponse(endpointWithoutAuth)) {
            return endpointWithoutAuth;
        }
        buildNoAuthEndpointCandidates(endpointPath).forEach((candidate) => {
            rfNoAuthEndpointCache.delete(candidate);
        });
    }

    if (authCandidates.length === 0) {
        return normalizeFetchResponse(await queuedFetchWithRetry(url, { headers: buildHEETHeaders() }));
    }

    for (const authorization of authCandidates) {
        authAttempts += 1;
        response = normalizeFetchResponse(await queuedFetchWithRetry(url, { headers: buildHEETHeaders(authorization) }));
        if (!isUnauthorizedResponse(response)) {
            rfPreferredAuthorization = authorization;
            return response;
        }
    }

    if (authAttempts > 0 && isUnauthorizedResponse(response)) {
        const withoutAuthResponse = normalizeFetchResponse(await queuedFetchWithRetry(url, { headers: buildHEETHeaders() }));
        if (!isUnauthorizedResponse(withoutAuthResponse)) {
            cacheNoAuthEndpoint(endpointPath);
            rfPreferredAuthorization = null;
            return withoutAuthResponse;
        }
        rfPreferredAuthorization = null;
        return withoutAuthResponse;
    }

    return response;
}

async function fetchChangesMetrics(config) {
    const { buCode, orgLevel, orgName } = config;
    const url = new URL(`${HEET_API_BASE}/changes/v1/metrics`);

    if (buCode) url.searchParams.append('businessUnitId', buCode);
    if (orgLevel === '2' && orgName) url.searchParams.append('level2', orgName);
    if (orgLevel === '3' && orgName) url.searchParams.append('level3', orgName);
    if (orgLevel === '4' && orgName) url.searchParams.append('level4', orgName);
    if (orgLevel === '5' && orgName) url.searchParams.append('level5', orgName);

    const response = await fetchHEETWithAuth(url.toString());
    if (!response.ok) {
        throw new Error(`HEET metrics API error: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

async function fetchReleaseFrequencyMetricsV1(config) {
    const { buCode, buName, orgLevel, orgName, years } = config;
    const url = new URL(`${HEET_API_BASE}/metrics/release-frequency/v1`);
    const { dateFrom, dateTo } = buildMonthRangeForYears(years);

    if (buCode) url.searchParams.append('businessUnitId', buCode);
    if (buName) url.searchParams.append('businessUnitName', buName);
    if (orgLevel === '1' && orgName) url.searchParams.append('level1', orgName);
    if (orgLevel === '2' && orgName) url.searchParams.append('level2', orgName);
    if (orgLevel === '3' && orgName) url.searchParams.append('level3', orgName);
    if (orgLevel === '4' && orgName) url.searchParams.append('level4', orgName);
    if (orgLevel === '5' && orgName) url.searchParams.append('level5', orgName);
    url.searchParams.append('dateFrom', dateFrom);
    url.searchParams.append('dateTo', dateTo);

    const response = await fetchHEETWithAuth(url.toString());
    if (!response.ok) {
        throw new Error(`HEET release-frequency/v1 API error: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

function buildYearMonthKeysFromYears(years) {
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth() + 1;
    const selectedYears = [...new Set((years || []).map(y => Number(y)).filter(Number.isFinite))].sort((a, b) => a - b);
    const result = [];

    for (const year of selectedYears) {
        const maxMonth = year === currentYear ? currentMonth : 12;
        for (let month = 1; month <= maxMonth; month++) {
            result.push(`${year}-${String(month).padStart(2, '0')}`);
        }
    }

    return result;
}

async function fetchReleaseFrequencyV1ChangesByDate(config, date, fields = []) {
    const { buCode, buName, orgLevel, orgName } = config;
    const url = new URL(`${HEET_API_BASE}/metrics/release-frequency/v1/changes`);

    if (buCode) url.searchParams.append('businessUnitId', buCode);
    if (buName) url.searchParams.append('businessUnitName', buName);
    if (orgLevel === '1' && orgName) url.searchParams.append('level1', orgName);
    if (orgLevel === '2' && orgName) url.searchParams.append('level2', orgName);
    if (orgLevel === '3' && orgName) url.searchParams.append('level3', orgName);
    if (orgLevel === '4' && orgName) url.searchParams.append('level4', orgName);
    if (orgLevel === '5' && orgName) url.searchParams.append('level5', orgName);
    url.searchParams.append('date', date);
    if (Array.isArray(fields)) {
        for (const field of fields) {
            if (field) url.searchParams.append('fields', field);
        }
    }

    const response = await fetchHEETWithAuth(url.toString());
    if (!response.ok) {
        throw new Error(`HEET release-frequency/v1/changes API error (${date}): ${response.status} ${response.statusText}`);
    }
    return response.json();
}

async function fetchReleaseFrequencyV1ChangesRange(config, options = {}) {
    const monthKeys = buildYearMonthKeysFromYears(config.years);
    const maxMonths = Number.isFinite(options.maxMonths) ? options.maxMonths : RF_FALLBACK_CHANGES_RANGE_MAX_MONTHS;
    const concurrency = Number.isFinite(options.concurrency)
        ? Math.max(1, options.concurrency)
        : RF_FALLBACK_CHANGES_RANGE_CONCURRENCY;
    const fields = Array.isArray(options.fields) && options.fields.length > 0
        ? options.fields
        : RF_DEFAULT_CHANGE_FIELDS;
    const queriedMonths = monthKeys.length > maxMonths ? monthKeys.slice(monthKeys.length - maxMonths) : monthKeys;

    const buckets = [];
    let index = 0;

    const workers = Array.from({ length: Math.min(concurrency, queriedMonths.length) }, async () => {
        while (index < queriedMonths.length) {
            const currentDate = queriedMonths[index++];
            try {
                const cacheKey = buildReleaseFreqV1ChangesMonthCacheKey(config, currentDate, fields);
                const changes = await cachedCall(
                    cacheKey,
                    () => fetchReleaseFrequencyV1ChangesByDate(config, currentDate, fields),
                    { clone: true }
                );
                buckets.push({ date: currentDate, changes: Array.isArray(changes) ? changes : [] });
            } catch (err) {
                console.warn(`[ReleaseFreq] /metrics/release-frequency/v1/changes failed for ${currentDate}:`, err);
            }
        }
    });

    await Promise.all(workers);

    buckets.sort((a, b) => String(a.date).localeCompare(String(b.date)));

    return {
        requestedMonths: queriedMonths.length,
        fetchedMonths: buckets.length,
        buckets
    };
}

function calculateMonthsBetween(dateFrom, dateTo) {
    const from = parseYearMonthTextSafe(dateFrom);
    const to = parseYearMonthTextSafe(dateTo);
    if (!from || !to) return null;
    const months = (to.year - from.year) * 12 + (to.month - from.month) + 1;
    return months > 0 ? months : null;
}

function parseYearMonthTextSafe(value) {
    if (typeof value !== 'string') return null;
    const m = value.trim().match(/^(\d{4})-(\d{2})$/);
    if (!m) return null;
    return { year: Number(m[1]), month: Number(m[2]) };
}

async function fetchPodsV1(config, options = {}) {
    const { buCode, buName, orgLevel, orgName, years } = config;
    const url = new URL(`${HEET_API_BASE}/pods/v1`);
    const { dateFrom, dateTo } = buildMonthRangeForYears(years);
    const inferredMonths = calculateMonthsBetween(dateFrom, dateTo);
    const lastMonthsToIncludeInMetrics = Number.isFinite(options.lastMonthsToIncludeInMetrics)
        ? options.lastMonthsToIncludeInMetrics
        : inferredMonths;
    const minimumPercentageOfMembersFromOrg = options.minimumPercentageOfMembersFromOrg;

    if (buCode) url.searchParams.append('businessUnitId', buCode);
    if (buName) url.searchParams.append('businessUnitName', buName);
    if (orgLevel === '1' && orgName) url.searchParams.append('level1', orgName);
    if (orgLevel === '2' && orgName) url.searchParams.append('level2', orgName);
    if (orgLevel === '3' && orgName) url.searchParams.append('level3', orgName);
    if (orgLevel === '4' && orgName) url.searchParams.append('level4', orgName);
    if (orgLevel === '5' && orgName) url.searchParams.append('level5', orgName);
    if (Number.isFinite(lastMonthsToIncludeInMetrics) && lastMonthsToIncludeInMetrics > 0) {
        url.searchParams.append('lastMonthsToIncludeInMetrics', String(lastMonthsToIncludeInMetrics));
    }
    if (Number.isFinite(minimumPercentageOfMembersFromOrg)) {
        url.searchParams.append('minimumPercentageOfMembersFromOrg', String(minimumPercentageOfMembersFromOrg));
    }

    const response = await fetchHEETWithAuth(url.toString());
    if (!response.ok) {
        throw new Error(`HEET pods/v1 API error: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

async function fetchPodsV1Metrics(config, options = {}) {
    const { buCode, buName, orgLevel, orgName } = config;
    const url = new URL(`${HEET_API_BASE}/pods/v1/metrics`);
    const minimumPercentageOfMembersFromOrg = options.minimumPercentageOfMembersFromOrg;

    if (buCode) url.searchParams.append('businessUnitId', buCode);
    if (buName) url.searchParams.append('businessUnitName', buName);
    if (orgLevel === '1' && orgName) url.searchParams.append('level1', orgName);
    if (orgLevel === '2' && orgName) url.searchParams.append('level2', orgName);
    if (orgLevel === '3' && orgName) url.searchParams.append('level3', orgName);
    if (orgLevel === '4' && orgName) url.searchParams.append('level4', orgName);
    if (orgLevel === '5' && orgName) url.searchParams.append('level5', orgName);
    if (Number.isFinite(minimumPercentageOfMembersFromOrg)) {
        url.searchParams.append('minimumPercentageOfMembersFromOrg', String(minimumPercentageOfMembersFromOrg));
    }

    const response = await fetchHEETWithAuth(url.toString());
    if (!response.ok) {
        throw new Error(`HEET pods/v1/metrics API error: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

async function fetchPodV1ById(podId, options = {}) {
    if (!podId && podId !== 0) {
        throw new Error('podId is required');
    }

    const url = new URL(`${HEET_API_BASE}/pods/v1/${encodeURIComponent(String(podId))}`);
    const lastMonthsToIncludeInMetrics = Number.isFinite(options.lastMonthsToIncludeInMetrics)
        ? options.lastMonthsToIncludeInMetrics
        : null;

    if (Number.isFinite(lastMonthsToIncludeInMetrics) && lastMonthsToIncludeInMetrics > 0) {
        url.searchParams.append('lastMonthsToIncludeInMetrics', String(lastMonthsToIncludeInMetrics));
    }

    const response = await fetchHEETWithAuth(url.toString());
    if (!response.ok) {
        throw new Error(`HEET pods/v1/{podId} API error: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

function buildISODateRangeForYears(years) {
    const { dateFrom, dateTo } = buildMonthRangeForYears(years);
    const from = parseYearMonthTextSafe(dateFrom);
    const to = parseYearMonthTextSafe(dateTo);
    const now = new Date();

    if (!from || !to) {
        return {
            afterDateTime: `${now.getUTCFullYear()}-01-01T00:00:00Z`,
            beforeDateTime: now.toISOString()
        };
    }

    const afterDateTime = `${String(from.year).padStart(4, '0')}-${String(from.month).padStart(2, '0')}-01T00:00:00Z`;
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth() + 1;
    const isCurrentMonth = to.year === currentYear && to.month === currentMonth;
    let beforeDateTime = now.toISOString();

    if (!isCurrentMonth) {
        const lastDay = new Date(Date.UTC(to.year, to.month, 0)).getUTCDate();
        beforeDateTime = `${String(to.year).padStart(4, '0')}-${String(to.month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}T23:59:59Z`;
    }

    return { afterDateTime, beforeDateTime };
}

async function fetchPodV1ChangesById(podId, config = {}, options = {}) {
    if (!podId && podId !== 0) {
        throw new Error('podId is required');
    }

    const url = new URL(`${HEET_API_BASE}/pods/v1/${encodeURIComponent(String(podId))}/changes`);
    const rangeFromYears = buildISODateRangeForYears(config.years || []);
    const afterDateTime = options.afterDateTime || rangeFromYears.afterDateTime;
    const beforeDateTime = options.beforeDateTime || rangeFromYears.beforeDateTime;
    const fields = Array.isArray(options.fields) && options.fields.length > 0
        ? options.fields
        : RF_DEFAULT_CHANGE_FIELDS;

    if (afterDateTime) url.searchParams.append('afterDateTime', afterDateTime);
    if (beforeDateTime) url.searchParams.append('beforeDateTime', beforeDateTime);
    for (const field of fields) {
        if (field) url.searchParams.append('fields', field);
    }

    const response = await fetchHEETWithAuth(url.toString());
    if (!response.ok) {
        throw new Error(`HEET pods/v1/{podId}/changes API error: ${response.status} ${response.statusText}`);
    }
    return {
        query: { podId: String(podId), afterDateTime, beforeDateTime, fields },
        changes: await response.json()
    };
}

async function fetchPodV1MembersById(podId) {
    if (!podId && podId !== 0) {
        throw new Error('podId is required');
    }

    const url = new URL(`${HEET_API_BASE}/pods/v1/${encodeURIComponent(String(podId))}/members`);
    const response = await fetchHEETWithAuth(url.toString());
    if (!response.ok) {
        throw new Error(`HEET pods/v1/{podId}/members API error: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

function extractPodMembersArray(payload) {
    if (Array.isArray(payload)) return payload;
    if (!payload || typeof payload !== 'object') return [];
    if (Array.isArray(payload.members)) return payload.members;
    if (Array.isArray(payload.items)) return payload.items;
    if (Array.isArray(payload.data)) return payload.data;
    return [];
}

function getPodMembersHeadcount(payload) {
    const members = extractPodMembersArray(payload);
    return members.length > 0 ? members.length : null;
}

function applyMembersHeadcountToRows(rows, podMembersPayload) {
    const headcount = getPodMembersHeadcount(podMembersPayload);
    if (!Number.isFinite(headcount) || headcount <= 0) {
        return Array.isArray(rows) ? rows : [];
    }

    const withHeadcount = (Array.isArray(rows) ? rows : []).map(row => ({
        ...row,
        headcount,
        ytdAvgHeadcount: headcount,
        rf: null,
        ytdRF: null,
        change: null
    }));

    return normalizeReleaseFrequencyRows(withHeadcount);
}

function buildReleaseFreqTreeNodesFromPods(payload, options = {}) {
    const pods = getCachedPodRowsFromPayload(payload);
    const includePersons = options.includePersons === true;
    const enablePersonExpansion = options.enablePersonExpansion !== false;
    const dedupe = new Set();

    const root = {
        id: 'root',
        label: options.rootLabel || 'Organization',
        level: 0,
        type: 'root',
        children: [],
        pods: []
    };

    const childMap = new Map();
    const getOrCreateChild = (parent, depth, value) => {
        const nodeId = buildTreeNodeId(parent.id, depth, value);
        const mapKey = `${parent.id}::${nodeId}`;
        let existing = childMap.get(mapKey);
        if (!existing) {
            existing = {
                id: nodeId,
                label: value,
                type: 'org',
                level: depth,
                children: [],
                pods: []
            };
            childMap.set(mapKey, existing);
            parent.children.push(existing);
        }
        return existing;
    };

    for (const pod of pods) {
        const podId = getPodIdFromPayload(pod);
        if (!podId) {
            continue;
        }
        if (dedupe.has(podId)) {
            continue;
        }
        dedupe.add(podId);

        const podPath = getPodOrgPath(pod);
        let current = root;
        podPath.forEach((pathItem, depth) => {
            current = getOrCreateChild(current, depth + 1, pathItem);
        });

        const podNode = {
            id: `pod:${podId}`,
            podId,
            label: getPodNameFromPayload(pod),
            type: 'pod',
            level: podPath.length + 1,
            path: [...podPath],
            children: [],
            membersLoaded: false,
            hasMembers: includePersons || enablePersonExpansion,
            payload
        };

        if (includePersons && releaseFreqData?.podMembersById) {
            const cachedMembersPayload = releaseFreqData.podMembersById[podId] || releaseFreqData.podMembersById[String(podId)];
            const cachedMembers = extractPodMembersArray(cachedMembersPayload);
            if (cachedMembers.length > 0) {
                podNode.children = getPersonNodesFromPod(podId, cachedMembers);
                podNode.membersLoaded = true;
            }
        }
        current.pods.push(podNode);
    }

    const sortByLabel = (list) => list.sort((a, b) => a.label.localeCompare(b.label));
    const sortRecursive = (node) => {
        sortByLabel(node.children);
        sortByLabel(node.pods);
        node.children.forEach(sortRecursive);
    };
    sortRecursive(root);

    return root;
}

function getPersonNodesFromPod(podId, membersPayload) {
    const members = extractPodMembersArray(membersPayload);
    return members
        .map(member => ({
            id: `person:${encodeURIComponent(String(podId || 'unknown'))}:${encodeURIComponent(normalizePersonIdentifier(getPersonId(member), getPersonName(member)))}`,
            podId,
            psid: normalizePersonIdentifier(getPersonId(member), getPersonName(member)),
            label: getPersonName(member),
            type: 'person'
        }))
        .filter(member => member.psid || member.label);
}

function parseYearMonthSafe(value) {
    const text = normalizeTextValue(value);
    if (!text) return null;
    const match = text.match(/^(\d{4})-(\d{1,2})$/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return null;
    return { key: `${match[1]}-${String(month).padStart(2, '0')}`, year, month };
}

function compareYearMonthDesc(a, b) {
    const aa = parseYearMonthSafe(a);
    const bb = parseYearMonthSafe(b);
    if (!aa && !bb) return 0;
    if (!aa) return 1;
    if (!bb) return -1;
    if (aa.year !== bb.year) return bb.year - aa.year;
    return bb.month - aa.month;
}

function extractLatestPodRfMetric(pod) {
    if (!pod || typeof pod !== 'object') return null;
    const values = pod?.metrics?.pdtppy?.values;
    const candidates = [];

    if (Array.isArray(values)) {
        for (const row of values) {
            if (!row || typeof row !== 'object') continue;
            const dateKey = normalizeTextValue(row?.date || row?.month || row?.yearMonth || row?.key);
            const value = Number(row?.value ?? row?.pdtppy ?? row?.rf);
            if (!dateKey || !Number.isFinite(value)) continue;
            candidates.push({ date: dateKey, rf: value });
        }
    } else if (values && typeof values === 'object') {
        for (const [dateKey, rawValue] of Object.entries(values)) {
            const rfValue = Number(
                rawValue && typeof rawValue === 'object'
                    ? (rawValue.value ?? rawValue.pdtppy ?? rawValue.rf)
                    : rawValue
            );
            if (!Number.isFinite(rfValue)) continue;
            candidates.push({ date: dateKey, rf: rfValue });
        }
    }

    if (candidates.length === 0) {
        const fallback = Number(pod?.metrics?.pdtppy?.value);
        if (Number.isFinite(fallback)) {
            return { date: '', rf: fallback };
        }
        return null;
    }

    candidates.sort((a, b) => compareYearMonthDesc(a.date, b.date));
    return candidates[0] || null;
}

function formatReleaseFreqMonthLabel(dateKey) {
    const parsed = parseYearMonthSafe(dateKey);
    if (!parsed) return '--';
    return new Date(Date.UTC(parsed.year, parsed.month - 1, 1)).toLocaleString('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
    });
}

export function buildReleaseFreqOrgInsights(config = {}) {
    const scopeType = config.scopeType || 'org';
    const scopePodId = normalizeTextValue(config.scopeType === 'pod' ? config.scopeId : config.scopePodId);
    const scopePerson = normalizeTextValue(config.scopeType === 'person' ? config.scopeId : '');

    const podsById = new Map();
    const addPodsFromPayload = (payload) => {
        const podRows = getCachedPodRowsFromPayload(payload);
        for (const pod of podRows) {
            const podId = getPodIdFromPayload(pod);
            if (!podId) continue;
            const current = podsById.get(podId) || {};
            podsById.set(podId, {
                ...current,
                podId,
                podName: getPodNameFromPayload(pod),
                payload: pod
            });
        }
    };

    addPodsFromPayload(releaseFreqData.podsV1);
    addPodsFromPayload(releaseFreqData.podsV1Metrics);
    if (releaseFreqData.podV1ById && typeof releaseFreqData.podV1ById === 'object') {
        for (const payload of Object.values(releaseFreqData.podV1ById)) {
            addPodsFromPayload(payload);
        }
    }

    const membersByPod = new Map();
    if (releaseFreqData.podMembersById && typeof releaseFreqData.podMembersById === 'object') {
        for (const [podIdRaw, payload] of Object.entries(releaseFreqData.podMembersById)) {
            const podId = normalizeTextValue(podIdRaw);
            const members = extractPodMembersArray(payload);
            if (!members.length) continue;
            membersByPod.set(podId, members);
            if (!podsById.has(podId)) {
                podsById.set(podId, {
                    podId,
                    podName: `Pod ${podId}`,
                    payload: null
                });
            }
        }
    }

    const selectedPodIds = (() => {
        if (scopeType === 'pod' && scopePodId) return new Set([scopePodId]);
        if (scopeType === 'person' && scopePodId) return new Set([scopePodId]);
        return new Set(podsById.keys());
    })();

    const uniquePeople = new Set();
    const codingPeople = new Set();
    const nonCodingPeople = new Set();
    const unknownPeople = new Set();
    const roleCounts = new Map();
    const podPeopleCounts = new Map();

    for (const podId of selectedPodIds) {
        const members = membersByPod.get(podId) || [];
        podPeopleCounts.set(podId, members.length);
        for (const member of members) {
            const personKey = getMemberKeyForDedupe(member);
            if (!personKey) continue;
            if (scopeType === 'person' && scopePerson && personKey !== scopePerson) continue;
            uniquePeople.add(personKey);

            const role = getPersonRole(member) || RF_MEMBER_ROLE_FALLBACK;
            roleCounts.set(role, (roleCounts.get(role) || 0) + 1);

            const codingClass = classifyMemberCoding(member);
            if (codingClass === 'coding') {
                codingPeople.add(personKey);
            } else if (codingClass === 'non-coding') {
                nonCodingPeople.add(personKey);
            } else {
                unknownPeople.add(personKey);
            }
        }
    }

    const pods = [];
    for (const podId of selectedPodIds) {
        const podEntry = podsById.get(podId);
        if (!podEntry) continue;

        const metricFromPodPayload = extractLatestPodRfMetric(podEntry.payload);
        let latestMetric = metricFromPodPayload;

        const changePayload = releaseFreqData?.podChangesById?.[podId];
        if (changePayload) {
            const rows = normalizeReleaseFrequencyRows(changePayload?.changes || changePayload);
            const latestRow = rows.length ? rows[rows.length - 1] : null;
            if (latestRow && Number.isFinite(latestRow.rf)) {
                const rowMetric = {
                    date: normalizeTextValue(latestRow.date || `${latestRow.year}-${String((latestRow.monthIdx || 0) + 1).padStart(2, '0')}`),
                    rf: Number(latestRow.rf)
                };
                if (!latestMetric || compareYearMonthDesc(rowMetric.date, latestMetric.date) < 0) {
                    latestMetric = rowMetric;
                }
            }
        }

        pods.push({
            podId,
            podName: podEntry.podName || `Pod ${podId}`,
            headcount: podPeopleCounts.get(podId) || 0,
            latestRF: latestMetric ? latestMetric.rf : null,
            latestDate: latestMetric ? latestMetric.date : ''
        });
    }

    pods.sort((a, b) => {
        const av = Number.isFinite(a.latestRF) ? a.latestRF : -Infinity;
        const bv = Number.isFinite(b.latestRF) ? b.latestRF : -Infinity;
        if (av !== bv) return bv - av;
        return a.podName.localeCompare(b.podName);
    });

    const topRoles = [...roleCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([role, people]) => ({ role, people }));

    return {
        pods,
        podsCount: selectedPodIds.size,
        peopleCount: uniquePeople.size,
        codingCount: codingPeople.size,
        nonCodingCount: nonCodingPeople.size,
        unknownCount: unknownPeople.size,
        roles: topRoles
    };
}

function renderReleaseFreqOrgInsights(config = {}) {
    const section = document.getElementById('rfOrgInsightsSection');
    if (!section) return;

    const insights = buildReleaseFreqOrgInsights(config);
    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    setText('rfPodsCountValue', String(insights.podsCount));
    setText('rfPeopleCountValue', String(insights.peopleCount));
    setText('rfCodingCountValue', String(insights.codingCount));
    setText('rfNonCodingCountValue', String(insights.nonCodingCount));

    const summary = document.getElementById('rfOrgInsightSummary');
    if (summary) {
        summary.textContent = insights.unknownCount > 0
            ? `Coding vs non-coding is inferred from role/title hints. Unknown classification: ${insights.unknownCount} people.`
            : 'Coding vs non-coding inferred from role/title hints and activity fields.';
    }

    const rolesBody = document.getElementById('rfRolesTableBody');
    if (rolesBody) {
        if (!insights.roles.length) {
            rolesBody.innerHTML = '<tr><td colspan="2" style="text-align:center;">No role data available for the selected scope</td></tr>';
        } else {
            rolesBody.innerHTML = insights.roles.map((item) => (
                `<tr><td>${escapeHtml(item.role)}</td><td>${releaseFreqFormatNumber(item.people, 0)}</td></tr>`
            )).join('');
        }
    }

    const podsBody = document.getElementById('rfPodsTableBody');
    if (podsBody) {
        if (!insights.pods.length) {
            podsBody.innerHTML = '<tr><td colspan="4" style="text-align:center;">No pod RF data available for the selected scope</td></tr>';
        } else {
            podsBody.innerHTML = insights.pods.map((pod) => (
                `<tr><td>${escapeHtml(pod.podName)}</td><td>${releaseFreqFormatNumber(pod.headcount, 0)}</td><td>${Number.isFinite(pod.latestRF) ? releaseFreqFormatNumber(pod.latestRF, 1) : '--'}</td><td>${escapeHtml(formatReleaseFreqMonthLabel(pod.latestDate))}</td></tr>`
            )).join('');
        }
    }

    section.style.display = '';
}

function buildMonthRangeForYears(years) {
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth() + 1;
    const selectedYears = (years || []).map(y => Number(y)).filter(Number.isFinite);
    if (!selectedYears.length) {
        return {
            dateFrom: `${currentYear}-${String(currentMonth).padStart(2, '0')}`,
            dateTo: `${currentYear}-${String(currentMonth).padStart(2, '0')}`
        };
    }

    const minYear = Math.min(...selectedYears);
    const maxYear = Math.max(...selectedYears);
    const fromMonth = 1;
    const toMonth = maxYear >= currentYear ? currentMonth : 12;

    return {
        dateFrom: `${minYear}-${String(fromMonth).padStart(2, '0')}`,
        dateTo: `${maxYear}-${String(toMonth).padStart(2, '0')}`
    };
}

async function fetchChangesSscMetrics(config) {
    const { buCode, orgLevel, orgName, years } = config;
    const url = new URL(`${HEET_API_BASE}/changes/v1/metrics/ssc`);
    const { dateFrom, dateTo } = buildMonthRangeForYears(years);

    if (buCode) url.searchParams.append('businessUnitId', buCode);
    if (orgLevel === '1' && orgName) url.searchParams.append('level1', orgName);
    if (orgLevel === '2' && orgName) url.searchParams.append('level2', orgName);
    if (orgLevel === '3' && orgName) url.searchParams.append('level3', orgName);
    if (orgLevel === '4' && orgName) url.searchParams.append('level4', orgName);
    if (orgLevel === '5' && orgName) url.searchParams.append('level5', orgName);
    url.searchParams.append('dateFrom', dateFrom);
    url.searchParams.append('dateTo', dateTo);

    const response = await fetchHEETWithAuth(url.toString());
    if (!response.ok) {
        throw new Error(`HEET metrics/ssc API error: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

function collectChangesMissingProductionFlag(yearlyData) {
    const candidates = [];

    for (const yearly of yearlyData || []) {
        const changes = Array.isArray(yearly?.changes) ? yearly.changes : [];
        for (const change of changes) {
            if (!change || typeof change !== 'object') continue;
            if (!change.changeId) continue;
            const hasProdFlag = change.productionSystem === true || change.productionSystem === false
                || (typeof change.productionSystem === 'string' && change.productionSystem.trim() !== '');
            if (!hasProdFlag) candidates.push(change);
        }
    }

    return candidates;
}

async function enrichYearlyChangesWithDetails(yearlyData, options = {}) {
    const maxLookups = Number.isFinite(options.maxLookups)
        ? Math.max(0, options.maxLookups)
        : RF_MAX_CHANGE_LOOKUPS;
    const concurrency = Number.isFinite(options.concurrency)
        ? Math.max(1, options.concurrency)
        : RF_YEARLY_CHANGES_LOOKUP_CONCURRENCY;

    const missingChanges = collectChangesMissingProductionFlag(yearlyData);
    const uniqueIds = [...new Set(missingChanges.map(change => String(change.changeId).trim()).filter(Boolean))];
    const cachedDetails = releaseFreqData.changeDetails && typeof releaseFreqData.changeDetails === 'object'
        ? releaseFreqData.changeDetails
        : {};

    const detailsById = {};
    const idsToFetch = [];
    for (const changeId of uniqueIds) {
        const existing = cachedDetails[changeId];
        if (existing && (existing.productionSystem === true || existing.productionSystem === false
            || (typeof existing.productionSystem === 'string' && String(existing.productionSystem).trim() !== ''))) {
            detailsById[changeId] = existing;
        } else {
            idsToFetch.push(changeId);
            if (idsToFetch.length >= Math.max(0, maxLookups)) break;
        }
    }

    if (Object.keys(detailsById).length === 0 && !idsToFetch.length) {
        return { requested: 0, enriched: 0, detailsById };
    }

    let index = 0;
    const workers = Array.from({ length: Math.min(concurrency, idsToFetch.length) }, async () => {
        while (index < idsToFetch.length) {
            const current = idsToFetch[index++];
            try {
                const detail = await cachedCall(
                    `manual:change:${current}`,
                    () => fetchChangeById(current),
                    { clone: true }
                );
                detailsById[current] = detail;
                cachedDetails[current] = detail;
                if (!releaseFreqData.changeDetails || typeof releaseFreqData.changeDetails !== 'object') {
                    releaseFreqData.changeDetails = {};
                }
                releaseFreqData.changeDetails[current] = detail;
            } catch (err) {
                console.warn(`[ReleaseFreq] Detail lookup failed for ${current}:`, err);
            }
        }
    });

    await Promise.all(workers);

    let enriched = 0;
    for (const yearly of yearlyData || []) {
        const changes = Array.isArray(yearly?.changes) ? yearly.changes : [];
        for (const change of changes) {
            if (!change || typeof change !== 'object' || !change.changeId) continue;
            const detail = detailsById[change.changeId] || cachedDetails[change.changeId] || null;
            if (
                change.productionSystem === true
                || change.productionSystem === false
                || (typeof change.productionSystem === 'string' && String(change.productionSystem).trim() !== '')
                || !detail
            ) {
                continue;
            }
            const validDetail = detail && (detail.productionSystem === true
                || detail.productionSystem === false
                || (typeof detail.productionSystem === 'string' && String(detail.productionSystem).trim() !== ''));
            if (!validDetail) continue;
            if (!detail || typeof detail !== 'object') continue;
            change.productionSystem = detail.productionSystem;
            enriched++;
            if (!change.plannedStartDate && detail.plannedStartDate) {
                change.plannedStartDate = detail.plannedStartDate;
            }
            if (!change.plannedEndDate && detail.plannedEndDate) {
                change.plannedEndDate = detail.plannedEndDate;
            }
        }
    }

    return {
        requested: idsToFetch.length,
        enriched,
        detailsById
    };
}

/**
 * Fetch all changes for a full year, month by month
 * Builds the monthly release counts needed for RF calculation
 * @param {Object} config - Configuration from UI
 * @returns {Promise<Array>} Processed monthly data
 */
async function fetchYearlyChanges(config, options = {}) {
    const { buCode, orgLevel, orgName, years } = config;
    const assignedToPsid = options.assignedToPsid || config.assignedToPsid;
    const requestedByPsid = options.requestedByPsid || config.requestedByPsid;
    const fields = Array.isArray(options.fields) && options.fields.length > 0
        ? options.fields
        : RF_DEFAULT_CHANGE_FIELDS;
    const concurrency = Number.isFinite(options.concurrency)
        ? Math.max(1, options.concurrency)
        : RF_YEARLY_CHANGES_CONCURRENCY;
    const selectedYears = [...new Set((years || []).map(year => parseInt(year, 10)).filter(Number.isFinite))];
    const allChanges = [];

    let index = 0;
    const workers = Array.from({ length: Math.min(concurrency, selectedYears.length) }, async () => {
        while (index < selectedYears.length) {
            const yearNum = selectedYears[index++];
            const startDate = `${yearNum}-01-01T00:00:00Z`;
            const now = new Date();
            const isCurrentYear = yearNum === now.getUTCFullYear();
            const endDate = isCurrentYear
                ? now.toISOString()
                : `${yearNum}-12-31T23:59:59Z`;

            const params = {
                afterDateTime: startDate,
                beforeDateTime: endDate
            };

            if (buCode) params.businessUnitId = buCode;
            if (orgLevel === '2' && orgName) params.level2 = orgName;
            if (orgLevel === '3' && orgName) params.level3 = orgName;
            if (orgLevel === '4' && orgName) params.level4 = orgName;
            if (orgLevel === '5' && orgName) params.level5 = orgName;
            if (assignedToPsid) params.assignedToPsid = assignedToPsid;
            if (requestedByPsid) params.requestedByPsid = requestedByPsid;
            const cacheKey = buildReleaseFreqChangesCacheKey(config, params, fields);
            const normalizedFields = normalizeChangeFields(fields);

            try {
                const changes = await cachedCall(
                    cacheKey,
                    () => fetchChanges(params, { fields: normalizedFields }),
                    { clone: true }
                );
                allChanges.push({ year: yearNum, changes });
            } catch (err) {
                console.warn(`[ReleaseFreq] Failed to fetch ${yearNum}:`, err);
            }
        }
    });

    await Promise.all(workers);
    allChanges.sort((a, b) => a.year - b.year);
    return allChanges;
}

/**
 * Process raw changes into monthly aggregated data for RF calculation
 * Only counts changes where productionSystem === true
 * @param {Array} yearlyData - Array of { year, changes[] }
 * @param {number} okrTarget - OKR target value
 * @returns {Array} Processed monthly data
 */
function processChangesToMonthly(yearlyData, okrTarget) {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const result = [];

    for (const { year, changes } of yearlyData) {
        // Group changes by month
        const monthlyBuckets = {};
        for (let m = 0; m < 12; m++) {
            monthlyBuckets[m] = { total: 0, production: 0 };
        }

        for (const change of changes) {
            // Use plannedStartDate to determine the month
            const date = new Date(change.plannedStartDate || change.plannedEndDate);
            if (isNaN(date.getTime())) continue;
            const monthIdx = date.getUTCMonth();

            monthlyBuckets[monthIdx].total++;
            if (isProductionChange(change.productionSystem)) {
                monthlyBuckets[monthIdx].production++;
            }
        }

        // Build monthly rows
        // NOTE: Headcount is not available from this API
        // For now we use config or fallback; will integrate headcount API later
        let ytdReleases = 0;
        let ytdDays = 0;
        let prevMonthReleases = null;

        for (let m = 0; m < 12; m++) {
            const bucket = monthlyBuckets[m];
            if (bucket.production === 0 && bucket.total === 0) continue;

            const calDays = new Date(year, m + 1, 0).getDate();
            const releases = bucket.production;

            ytdReleases += releases;
            ytdDays += calDays;

            result.push({
                month: `${monthNames[m]} ${year}`,
                year,
                monthIdx: m,
                rf: null,          // Needs headcount to calculate
                releases,
                releasesTotal: bucket.total,
                headcount: null,   // TBD: from headcount API or config
                calDays,
                ytdRF: null,       // Needs headcount
                ytdReleases,
                ytdDays,
                change: prevMonthReleases === null ? null : (releases - prevMonthReleases)
            });

            prevMonthReleases = releases;
        }
    }

    return result;
}

function updateReleaseFreqView(rows, config = {}, viewOptions = {}) {
    const normalizedRows = normalizeReleaseFrequencyRows(rows);
    if (normalizedRows.length === 0) {
        throw new Error('No valid monthly rows were found for Release Frequency');
    }

    const treeContext = {
        type: config.scopeType || 'org',
        id: config.scopeId || null,
        name: config.scopeName || null
    };
    const viewState = shouldSkipReleaseFreqViewUpdate(normalizedRows, config, treeContext);
    if (viewState.skip) {
        return;
    }

    const normalizedYears = [...new Set(normalizedRows.map(row => String(row.year)))];
    releaseFreqData.months = normalizedRows;
    releaseFreqData.config = {
        ...releaseFreqData.config,
        ...config,
        years: normalizedYears
    };

    const buCode = releaseFreqData.config.buCode || '--';
    const orgLevel = releaseFreqData.config.orgLevel || '--';
    const orgName = releaseFreqData.config.orgName || '--';
    const okrTarget = releaseFreqData.config.okrTarget || 306.9;

    const subtitleEl = document.getElementById('rfHeroSubtitle');
    if (subtitleEl) subtitleEl.textContent = `Level ${orgLevel} - ${orgName} - ${buCode}`;

    const teamBadge = document.getElementById('rfTeamBadge');
    if (teamBadge) teamBadge.textContent = orgName;

    const contextBadge = document.getElementById('rfContextBadge');
    if (contextBadge) {
        if (treeContext.type === 'pod' && treeContext.name) {
            contextBadge.textContent = `Pod: ${treeContext.name}`;
        } else if (treeContext.type === 'person' && treeContext.name) {
            contextBadge.textContent = `Person: ${treeContext.name}`;
        } else {
            contextBadge.textContent = `Scope: Organization`;
        }
    }

    try {
        const treeState = ensureReleaseFreqTreeState();
        const treeScopeKey = getTreeSelectionScopeKey(releaseFreqData.config || config);
        treeState.selected = {
            type: treeContext.type,
            id: treeContext.id,
            name: treeContext.name,
            scopeKey: treeScopeKey
        };
        if (treeContext.type === 'org') {
            treeState.organizationRows = normalizedRows;
            treeState.organizationConfigKey = buildReleaseFreqLoadKey(releaseFreqData.config);
        }
    } catch (_err) {
        // Defensive: avoid blocking the main rendering if tree state cannot be updated yet.
    }

    const renderTree = viewOptions.renderTree !== false;

    if (renderTree && shouldRenderReleaseFreqTree()) {
        void renderReleaseFreqTree({
            config: {
                ...releaseFreqData.config,
                rootLabel: releaseFreqData.config.orgName || 'Organization',
                includePersons: false
            }
        }).catch((error) => {
            console.warn('[ReleaseFreq] Failed to render tree from view update:', error);
        });
    }

    updateKPICards(releaseFreqData.months, okrTarget);
    updateOKRProgress(releaseFreqData.months, okrTarget);
    renderCharts(releaseFreqData.months, okrTarget, normalizedYears);
    renderDataTable(releaseFreqData.months, okrTarget);
    renderReleaseFreqOrgInsights({
        ...releaseFreqData.config,
        ...config
    });

    ['rfHero', 'rfChartSection', 'rfSecondaryCharts', 'rfTableSection', 'rfDefinitions', 'rfTreeSection', 'rfOrgInsightsSection'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = '';
    });

    rfLastReleaseFreqViewState = {
        rowsFingerprint: viewState.rowsFingerprint,
        scopeSignature: viewState.scopeSignature,
        yearsSignature: viewState.yearsSignature,
        okrTarget: viewState.okrTarget
    };
}

function buildReleaseFreqLoadToastMessage(dataSource) {
    return dataSource === 'heet-release-frequency-v1'
        ? 'Release Frequency loaded from API release-frequency/v1'
        : dataSource === 'heet-release-frequency-v1-changes'
            ? 'Release Frequency loaded from API release-frequency/v1/changes'
            : dataSource === 'heet-pods-v1-metrics'
                ? 'Release Frequency loaded from API pods/v1/metrics'
                : dataSource === 'heet-pod-v1-changes'
                    ? 'Release Frequency loaded from API pods/v1/{podId}/changes'
                    : dataSource === 'heet-pod-v1-id'
                        ? 'Release Frequency loaded from API pods/v1/{podId}'
                        : dataSource === 'heet-pods-v1'
                            ? 'Release Frequency loaded from API pods/v1'
                            : dataSource === 'heet-changes-v1-metrics-ssc'
                                ? 'Release Frequency loaded from API metrics/ssc'
                                : dataSource === 'heet-changes-v1-metrics'
                                    ? 'Release Frequency loaded from API metrics'
        : dataSource === 'sample'
            ? 'Release Frequency loaded with sample data'
            : 'Release Frequency loaded from API';
}

function computeShouldRenderTreeForLoad(config = {}, dataSource = 'sample') {
    const hasTreeSection = typeof document !== 'undefined' && !!document.getElementById('rfTreeSection');
    const hasTreePayload = Boolean(
        (Array.isArray(releaseFreqData.podsV1) && releaseFreqData.podsV1.length > 0)
        || (Array.isArray(releaseFreqData.podsV1Metrics) && releaseFreqData.podsV1Metrics.length > 0)
        || (releaseFreqData.podV1ById && typeof releaseFreqData.podV1ById === 'object' && Object.keys(releaseFreqData.podV1ById).length > 0)
        || (releaseFreqData.podChangesById && typeof releaseFreqData.podChangesById === 'object' && Object.keys(releaseFreqData.podChangesById).length > 0)
    );

    return hasTreeSection || hasTreePayload || dataSource !== 'heet-release-frequency-v1';
}

function prefetchTreePayloadForLoad(config = {}, dataSource = 'sample') {
    if (!computeShouldRenderTreeForLoad(config, dataSource) || !shouldPrefetchTreePayload()) {
        return;
    }

    void ensureReleaseFreqTreePayloadFromCache(config)
        .catch((error) => {
            console.warn('[ReleaseFreq] Tree payload prefetch failed:', error);
        });
}

/**
 * Load Release Frequency data
 * Reads config from the UI inputs and fetches data
 */
export async function loadReleaseFreqData() {
    const buCode = document.getElementById('rfBUCode')?.value?.trim() || 'RTN21231';
    const buName = document.getElementById('rfBUName')?.value?.trim() || '';
    const orgLevel = document.getElementById('rfOrgLevel')?.value || '2';
    const orgName = document.getElementById('rfOrgName')?.value?.trim() || 'CIB Technology';
    const podId = document.getElementById('rfPodId')?.value?.trim() || '';
    const okrTarget = parseFloat(document.getElementById('rfOKRTarget')?.value) || 306.9;

    // Get selected years
    const yearCheckboxes = document.querySelectorAll('.rf-year-chips input[type="checkbox"]:checked');
    const years = Array.from(yearCheckboxes).map(cb => cb.value);

    if (years.length === 0) {
        showToast('Please select at least one year', 'error');
        return;
    }

    const config = { buCode, buName, orgLevel, orgName, podId, okrTarget, years };
    const loadKey = buildReleaseFreqLoadKey(config);
    const inFlightLoad = rfLoadInFlight.get(loadKey);
    if (inFlightLoad) {
        console.log(`[ReleaseFreq] Reusing in-flight load for ${loadKey}`);
        await inFlightLoad;
        return;
    }

    const cachedLoad = getCachedValue(rfLoadResultCache, loadKey);
    if (cachedLoad && Array.isArray(cachedLoad.rows) && cachedLoad.rows.length > 0) {
        const cacheTreeBucketKey = buildReleaseFreqTreeBucketKey(config);
        try {
            const cachedDataSource = cachedLoad.dataSource || 'sample';
            if (cachedLoad.releaseFrequencyV1Payload !== undefined) {
                releaseFreqData.releaseFrequencyV1 = cachedLoad.releaseFrequencyV1Payload;
            }
            if (cachedLoad.releaseFrequencyV1Changes !== undefined) {
                releaseFreqData.releaseFrequencyV1Changes = cachedLoad.releaseFrequencyV1Changes;
            }
            if (cachedLoad.podsV1Payload !== undefined) {
                releaseFreqData.podsV1 = cachedLoad.podsV1Payload;
                if (Array.isArray(cachedLoad.podsV1Payload)) {
                    rfPodsV1TreeScopeKey = cachedLoad.podsV1TreeScopeKey || cacheTreeBucketKey;
                }
            }
            if (cachedLoad.metricsPayload !== undefined) {
                releaseFreqData.metrics = cachedLoad.metricsPayload;
            }
            if (cachedLoad.metricsSscPayload !== undefined) {
                releaseFreqData.metricsSsc = cachedLoad.metricsSscPayload;
            }
            if (cachedLoad.changeDetailsPayload && typeof cachedLoad.changeDetailsPayload === 'object') {
                releaseFreqData.changeDetails = cachedLoad.changeDetailsPayload;
            }
            if (cachedLoad.yearlyData && Array.isArray(cachedLoad.yearlyData)) {
                releaseFreqData.rawChanges = cachedLoad.yearlyData;
            }
            if (cachedLoad.podsV1MetricsPayload !== undefined) {
                releaseFreqData.podsV1Metrics = cachedLoad.podsV1MetricsPayload;
                rfPodsV1MetricsTreeScopeKey = cachedLoad.podsV1MetricsTreeScopeKey || cacheTreeBucketKey;
            }
            if (cachedLoad.podV1Payload && podId) {
                if (!releaseFreqData.podV1ById || typeof releaseFreqData.podV1ById !== 'object') {
                    releaseFreqData.podV1ById = {};
                }
                const resolvedPodId = String(cachedLoad.podV1Payload?.podId ?? podId);
                releaseFreqData.podV1ById[resolvedPodId] = cachedLoad.podV1Payload;
                rfPodV1ByIdTreeScopeKeys.set(
                    resolvedPodId,
                    (cachedLoad.podV1ByIdScopeKeys && cachedLoad.podV1ByIdScopeKeys[resolvedPodId]) || buildReleaseFreqTreeBucketKey(config)
                );
            }
            if (cachedLoad.podV1ChangesPayload && podId) {
                if (!releaseFreqData.podChangesById || typeof releaseFreqData.podChangesById !== 'object') {
                    releaseFreqData.podChangesById = {};
                }
                releaseFreqData.podChangesById[String(podId)] = cachedLoad.podV1ChangesPayload;
            }
            if (cachedLoad.podMembersPayload && podId) {
                if (!releaseFreqData.podMembersById || typeof releaseFreqData.podMembersById !== 'object') {
                    releaseFreqData.podMembersById = {};
                }
                releaseFreqData.podMembersById[String(podId)] = cachedLoad.podMembersPayload;
            }
            prefetchTreePayloadForLoad(config, cachedDataSource);
            const shouldRenderTree = computeShouldRenderTreeForLoad(config, cachedDataSource);
            updateReleaseFreqView(cachedLoad.rows, config, { renderTree: shouldRenderTree });
            showToast('Release Frequency loaded from local cache', 'success');
            return;
        } catch (cacheErr) {
            console.warn('[ReleaseFreq] Invalid local cache, refreshing from API:', cacheErr);
            rfLoadResultCache.delete(loadKey);
        }
    }

    let rows = [];
    let dataSource = 'sample';
    let releaseFrequencyV1Payload = null;
    let releaseFrequencyV1Changes = null;
    let podsV1MetricsPayload = null;
    let podV1Payload = null;
    let podV1ChangesPayload = null;
    let podMembersPayload = null;
    let podsV1Payload = null;
    let metricsPayload = null;
    let metricsSscPayload = null;
    let changeDetailsPayload = {};
    let yearlyData = [];

    let finishInFlight = null;
    const inFlightPromise = new Promise(resolve => {
        finishInFlight = resolve;
    });
    rfLoadInFlight.set(loadKey, inFlightPromise);
    const loadVersion = ++rfLoadExecutionVersion;
    rfLoadActiveRequestCount += 1;

    const isLatestLoad = () => loadVersion === rfLoadExecutionVersion;
    const abortIfStale = () => loadVersion !== rfLoadExecutionVersion;

    const commitLoadResult = async () => {
        if (!isLatestLoad()) {
            return false;
        }

        if (!Array.isArray(rows) || rows.length === 0) {
            return false;
        }

        releaseFreqData.releaseFrequencyV1 = releaseFrequencyV1Payload;
        releaseFreqData.releaseFrequencyV1Changes = releaseFrequencyV1Changes;
        releaseFreqData.podsV1Metrics = podsV1MetricsPayload;
        releaseFreqData.metrics = metricsPayload;
        releaseFreqData.metricsSsc = metricsSscPayload;
        releaseFreqData.changeDetails = changeDetailsPayload;
        releaseFreqData.rawChanges = Array.isArray(yearlyData) && yearlyData.length > 0 ? yearlyData : [];
        if (podsV1Payload !== null) {
            releaseFreqData.podsV1 = podsV1Payload;
        }

        if (podV1ChangesPayload && podId) {
            if (!releaseFreqData.podChangesById || typeof releaseFreqData.podChangesById !== 'object') {
                releaseFreqData.podChangesById = {};
            }
            releaseFreqData.podChangesById[String(podId)] = podV1ChangesPayload;
        }
        if (podMembersPayload && podId) {
            if (!releaseFreqData.podMembersById || typeof releaseFreqData.podMembersById !== 'object') {
                releaseFreqData.podMembersById = {};
            }
            releaseFreqData.podMembersById[String(podId)] = podMembersPayload;
        }
        if (podV1Payload && podId) {
            if (!releaseFreqData.podV1ById || typeof releaseFreqData.podV1ById !== 'object') {
                releaseFreqData.podV1ById = {};
            }
            const resolvedPodId = String(podV1Payload?.podId ?? podId);
            releaseFreqData.podV1ById[resolvedPodId] = podV1Payload;
            rfPodV1ByIdTreeScopeKeys.set(resolvedPodId, buildReleaseFreqTreeBucketKey(config));
        }
        if (podsV1Payload) {
            rfPodsV1TreeScopeKey = buildReleaseFreqTreeBucketKey(config);
        }
        if (podsV1MetricsPayload) {
            rfPodsV1MetricsTreeScopeKey = buildReleaseFreqTreeBucketKey(config);
        }

        const shouldRenderTree = computeShouldRenderTreeForLoad(config, dataSource);
        prefetchTreePayloadForLoad(config, dataSource);
        updateReleaseFreqView(rows, config, { renderTree: shouldRenderTree });

        const cacheTreeBucketKey = buildReleaseFreqTreeBucketKey(config);
        const cachePodScopeKeys = podV1Payload ? {
            [String(podV1Payload?.podId ?? podId)]: cacheTreeBucketKey
        } : null;
        setCachedValue(
            rfLoadResultCache,
            loadKey,
            {
                rows,
                dataSource,
                releaseFrequencyV1Payload,
                releaseFrequencyV1Changes,
                podsV1Payload,
                podsV1MetricsPayload,
                metricsPayload,
                metricsSscPayload,
                changeDetailsPayload,
                podV1Payload,
                podV1ChangesPayload,
                podMembersPayload,
                yearlyData,
                podsV1TreeScopeKey: podsV1Payload ? cacheTreeBucketKey : null,
                podsV1MetricsTreeScopeKey: podsV1MetricsPayload ? cacheTreeBucketKey : null,
                podV1ByIdScopeKeys: cachePodScopeKeys
            },
            RF_LOAD_CACHE_TTL_MS
        );
        showToast(buildReleaseFreqLoadToastMessage(dataSource), 'success');
        return true;
    };

    const totalLoadSteps = RF_LOAD_PROGRESS_STEPS;
    showLoadingProgress({
        totalItems: totalLoadSteps,
        showDetails: true,
        initialPhrase: 'Loading Release Frequency data...'
    });

    try {

        // Try real API first, fallback to sample data.
        // Try API calls even when no authorization token is available.
        // Some HEET endpoints in this module may be public or rely on other auth layers.
            if (abortIfStale()) return;
            updateProgress(5, 1, totalLoadSteps, 'Loading /metrics/release-frequency/v1');
            try {
                console.log('[ReleaseFreq] Fetching from /metrics/release-frequency/v1...');
                releaseFrequencyV1Payload = await cachedCall(
                    `${loadKey}:release-frequency-v1`,
                    () => fetchReleaseFrequencyMetricsV1({ buCode, buName, orgLevel, orgName, years }),
                    { ttlMs: RF_LOAD_CACHE_TTL_MS }
                );
                if (abortIfStale()) return;
                const rfV1Rows = normalizeReleaseFrequencyV1Payload(releaseFrequencyV1Payload, years);
                if (abortIfStale()) return;

                if (rfV1Rows.length > 0) {
                    rows = rfV1Rows;
                    dataSource = 'heet-release-frequency-v1';
                    console.log(`[ReleaseFreq] Loaded ${rfV1Rows.length} months from /metrics/release-frequency/v1`);
                }
            } catch (rfV1Err) {
                console.warn('[ReleaseFreq] /metrics/release-frequency/v1 failed, falling back:', rfV1Err);
            }

            if (abortIfStale()) return;
            updateProgress(12, 2, totalLoadSteps, 'Loading /pods/v1/metrics fallback');
            try {
                if (rows.length === 0) {
                    podsV1MetricsPayload = await cachedCall(
                        `${loadKey}:pods-v1-metrics`,
                        () => fetchPodsV1Metrics({ buCode, buName, orgLevel, orgName, years }),
                        { ttlMs: RF_LOAD_CACHE_TTL_MS }
                    );
                    if (abortIfStale()) return;
                    const podsMetricsRows = normalizePodsV1MetricsPayload(podsV1MetricsPayload, years);
                    if (abortIfStale()) return;

                    if (podsMetricsRows.length > 0) {
                        rows = podsMetricsRows;
                        dataSource = 'heet-pods-v1-metrics';
                        console.log(`[ReleaseFreq] Loaded ${podsMetricsRows.length} months from /pods/v1/metrics`);
                    }
                }
            } catch (podsMetricsErr) {
                console.warn('[ReleaseFreq] /pods/v1/metrics failed, falling back:', podsMetricsErr);
            }

            if (abortIfStale()) return;
            updateProgress(24, 3, totalLoadSteps, 'Loading /pods/v1/{podId}');
            try {
                if (rows.length === 0 && podId) {
                    podV1Payload = await cachedCall(
                        `${loadKey}:pod-v1:${podId}`,
                        () => fetchPodV1ById(podId),
                        { ttlMs: RF_LOAD_CACHE_TTL_MS }
                    );
                    if (abortIfStale()) return;
                    const podRows = normalizePodsV1MetricsPayload(podV1Payload, years);
                    if (abortIfStale()) return;
                        if (podRows.length > 0) {
                            const resolvedPodId = String(podV1Payload?.podId ?? podId);
                            rows = podRows;
                            dataSource = 'heet-pod-v1-id';
                            console.log(`[ReleaseFreq] Loaded ${podRows.length} months from /pods/v1/{podId} (${resolvedPodId})`);
                        }
                }
            } catch (podByIdEarlyErr) {
                console.warn('[ReleaseFreq] /pods/v1/{podId} (early) failed, falling back:', podByIdEarlyErr);
            }

            if (abortIfStale()) return;
            updateProgress(36, 4, totalLoadSteps, 'Loading /pods/v1/{podId}/changes');
            try {
                if (rows.length === 0) {
                    if (podId) {
                        const [podChangesResult, membersPayload] = await Promise.all([
                            cachedCall(
                                `${loadKey}:pod-v1-changes:${podId}`,
                                () => fetchPodV1ChangesById(podId, { years }, { fields: RF_DEFAULT_CHANGE_FIELDS }),
                                { ttlMs: RF_LOAD_CACHE_TTL_MS }
                            ),
                            cachedCall(
                                `${loadKey}:pod-v1-members:${podId}`,
                                () => fetchPodV1MembersById(podId),
                                { ttlMs: RF_LOAD_CACHE_TTL_MS }
                            ).catch(err => {
                                console.warn(`[ReleaseFreq] /pods/v1/{podId}/members failed for ${podId}:`, err);
                                return null;
                            })
                        ]);
                        if (abortIfStale()) return;
                        podV1ChangesPayload = podChangesResult;
                        podMembersPayload = membersPayload;
                        let podChangesRows = normalizeReleaseFrequencyRows(podChangesResult.changes);
                        if (abortIfStale()) return;
                        if (podMembersPayload) {
                            podChangesRows = applyMembersHeadcountToRows(podChangesRows, podMembersPayload);
                        }

                        if (podChangesRows.length > 0) {
                            rows = podChangesRows;
                            dataSource = 'heet-pod-v1-changes';
                            console.log(`[ReleaseFreq] Loaded ${podChangesRows.length} months from /pods/v1/{podId}/changes (${podId})`);
                        }
                    }
                }
            } catch (podChangesErr) {
                console.warn('[ReleaseFreq] /pods/v1/{podId}/changes failed, falling back:', podChangesErr);
            }

            if (abortIfStale()) return;
            updateProgress(48, 5, totalLoadSteps, 'Loading /pods/v1 hierarchy');
            try {
                if (rows.length === 0) {
                    podsV1Payload = await cachedCall(
                        `${loadKey}:pods-v1`,
                        () => fetchPodsV1({ buCode, buName, orgLevel, orgName, years }),
                        { ttlMs: RF_LOAD_CACHE_TTL_MS }
                    );
                    if (abortIfStale()) return;
                    const podsRows = normalizePodsV1Payload(podsV1Payload, years);
                    if (abortIfStale()) return;

                    if (podsRows.length > 0) {
                        rows = podsRows;
                        dataSource = 'heet-pods-v1';
                        console.log(`[ReleaseFreq] Loaded ${podsRows.length} months from /pods/v1`);
                    }
                }
            } catch (podsErr) {
                console.warn('[ReleaseFreq] /pods/v1 failed, falling back:', podsErr);
            }

            if (abortIfStale()) return;
            updateProgress(60, 6, totalLoadSteps, 'Loading fallback /changes APIs');
            try {
                if (rows.length > 0) {
                    await commitLoadResult();
                    return;
                }

                console.log('[ReleaseFreq] Fetching fallback data from Changes APIs...');

                metricsSscPayload = await cachedCall(
                    `${loadKey}:changes-v1-metrics-ssc`,
                    () => fetchChangesSscMetrics({ buCode, orgLevel, orgName, years }),
                    { ttlMs: RF_LOAD_CACHE_TTL_MS }
                ).catch(err => {
                    console.warn('[ReleaseFreq] /changes/v1/metrics/ssc failed:', err);
                    return null;
                });
                if (abortIfStale()) return;
                if (rows.length === 0 && metricsSscPayload) {
                    const sscRows = normalizeSscMetricsPayloadToMonthlyRows(metricsSscPayload, years);
                    if (abortIfStale()) return;
                    if (sscRows.length > 0) {
                        rows = sscRows;
                        dataSource = 'heet-changes-v1-metrics-ssc';
                        console.log(`[ReleaseFreq] Loaded ${sscRows.length} months from /changes/v1/metrics/ssc`);
                    }
                }

                updateProgress(72, 7, totalLoadSteps, 'Loading /changes/v1/metrics');
                if (rows.length === 0) {
                    metricsPayload = await cachedCall(
                        `${loadKey}:changes-v1-metrics`,
                        () => fetchChangesMetrics({ buCode, orgLevel, orgName }),
                        { ttlMs: RF_LOAD_CACHE_TTL_MS }
                    ).catch(err => {
                        console.warn('[ReleaseFreq] /changes/v1/metrics failed:', err);
                        return null;
                    });
                    if (abortIfStale()) return;
                    if (metricsPayload) {
                        const metricsRows = normalizeMetricsPayloadToMonthlyRows(metricsPayload, years);
                        if (abortIfStale()) return;
                        if (metricsRows.length > 0) {
                            rows = metricsRows;
                            dataSource = 'heet-changes-v1-metrics';
                            console.log(`[ReleaseFreq] Loaded ${metricsRows.length} months from /changes/v1/metrics`);
                        }
                    }
                }

                if (rows.length === 0) {
                    const requestedMonths = buildYearMonthKeysFromYears(years).length;
                    const fallbackMonths = Math.max(
                        1,
                        Math.min(requestedMonths, RF_FALLBACK_CHANGES_RANGE_MAX_MONTHS)
                    );
                    const changesRange = await cachedCall(
                        `${loadKey}:release-frequency-v1-changes:${fallbackMonths}`,
                        () => fetchReleaseFrequencyV1ChangesRange(
                            { buCode, buName, orgLevel, orgName, years },
                            {
                                maxMonths: fallbackMonths,
                                concurrency: RF_FALLBACK_CHANGES_RANGE_CONCURRENCY,
                                fields: RF_DEFAULT_CHANGE_FIELDS
                            }
                        ),
                        { ttlMs: RF_LOAD_CACHE_TTL_MS }
                    );
                    if (abortIfStale()) return;
                    releaseFrequencyV1Changes = changesRange.buckets;
                    const rfV1ChangesRows = normalizeReleaseFrequencyV1ChangesBuckets(changesRange.buckets, years);
                    if (abortIfStale()) return;
                    if (rfV1ChangesRows.length > 0) {
                        rows = rfV1ChangesRows;
                        dataSource = 'heet-release-frequency-v1-changes';
                        console.log(`[ReleaseFreq] Loaded ${rfV1ChangesRows.length} months from /metrics/release-frequency/v1/changes`);
                    }
                }

                if (abortIfStale()) return;
                updateProgress(84, 8, totalLoadSteps, 'Loading /metrics/release-frequency/v1/changes');
                if (rows.length === 0) {
                    yearlyData = await cachedCall(
                        `${loadKey}:changes-v1-yearly`,
                        () => fetchYearlyChanges(
                            { buCode, orgLevel, orgName, years },
                            {
                                fields: RF_DEFAULT_CHANGE_FIELDS,
                                concurrency: RF_YEARLY_CHANGES_CONCURRENCY
                            }
                        ),
                        {
                            ttlMs: RF_LOAD_CACHE_TTL_MS,
                            clone: true
                        }
                    );
                    if (abortIfStale()) return;
                    const enrichment = await enrichYearlyChangesWithDetails(yearlyData, {
                        maxLookups: RF_MAX_CHANGE_LOOKUPS,
                        concurrency: RF_YEARLY_CHANGES_LOOKUP_CONCURRENCY
                    });
                    if (abortIfStale()) return;
                    if (enrichment.requested > 0) {
                        console.log(`[ReleaseFreq] Enriched productionSystem from /changes/v1/{changeId}: ${enrichment.enriched}/${enrichment.requested}`);
                    }
                    changeDetailsPayload = enrichment.detailsById;

                    const processed = processChangesToMonthly(yearlyData, okrTarget);
                    if (abortIfStale()) return;
                    if (processed.length > 0) {
                        rows = processed;
                        dataSource = 'heet-changes-v1';
                        console.log(`[ReleaseFreq] Loaded ${processed.length} months from /changes/v1`);
                    } else {
                        console.warn('[ReleaseFreq] API returned no data, using sample data');
                        rows = generateSampleData(years, okrTarget);
                    }
                }

            } catch (apiErr) {
                console.warn('[ReleaseFreq] API call failed, using sample data:', apiErr);
                rows = generateSampleData(years, okrTarget);
                if (abortIfStale()) return;
            }
        await commitLoadResult();
    } catch (error) {
        console.error('[ReleaseFreq] Error loading data:', error);
        showToast('Error loading Release Frequency data', 'error');
    } finally {
        if (typeof finishInFlight === 'function') finishInFlight();
        rfLoadInFlight.delete(loadKey);
        rfLoadActiveRequestCount = Math.max(0, rfLoadActiveRequestCount - 1);
        if (rfLoadActiveRequestCount === 0) {
            updateProgress(100, totalLoadSteps, totalLoadSteps, 'Release Frequency loaded');
            hideLoadingProgress();
        }
    }
}

export function __resetReleaseFreqInternalCaches() {
    rfEndpointCache.clear();
    rfEndpointInFlight.clear();
    rfLoadInFlight.clear();
    rfLoadResultCache.clear();
    rfLastReleaseFreqViewState = null;
    rfNoAuthEndpointCache.clear();
    for (const [, timer] of rfTreeActionTimers) {
        if (timer?.timerId) {
            clearTimeout(timer.timerId);
        }
    }
    rfTreeActionTimers.clear();
    rfTreeRenderTimers.clear();
    rfTreeBuildInFlight.clear();
    rfTreePersonInFlight.clear();
    rfTreeSelectionInFlight.clear();
    if (rfTreeEventsBound && rfTreeEventsContainer) {
        rfTreeEventsContainer.removeEventListener('click', handleReleaseFreqTreeClick);
    }
    rfTreeEventsBound = false;
    rfTreeEventsContainer = null;
    rfTreeRenderRequestId = 0;
    rfTreeSelectionSequence = 0;
    rfPreferredAuthorization = null;
    rfPodsV1TreeScopeKey = null;
    rfPodsV1MetricsTreeScopeKey = null;
    rfPodV1ByIdTreeScopeKeys.clear();
    rfTreePayloadRowsCache = new WeakMap();
    rfLoadExecutionVersion = 0;
    rfLoadActiveRequestCount = 0;
    releaseFreqData.tree = {
        nodes: null,
        expanded: new Set(),
        organizationRows: null,
        organizationConfigKey: null,
        selected: {
            type: 'org',
            id: null,
            name: null,
            scopeKey: null
        },
        lastBuildKey: null
    };
    releaseFreqData.personRowsByPsid = {};
}

/**
 * Load Release Frequency directly from a payload.
 * Useful while wiring new API responses incrementally.
 */
export function loadReleaseFreqDataFromPayload(payload, config = {}) {
    try {
        updateReleaseFreqView(payload, config);
        showToast('Release Frequency payload loaded successfully', 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid payload:', error);
        showToast('Invalid Release Frequency payload', 'error');
        return false;
    }
}

/**
 * Load Release Frequency using /changes/v1/metrics payload directly.
 * Expects the full object response from the metrics endpoint.
 */
export function loadReleaseFreqMetricsFromPayload(payload, config = {}) {
    try {
        const selectedYears = config.years || releaseFreqData.config?.years || null;
        const rows = normalizeMetricsPayloadToMonthlyRows(payload, selectedYears);
        if (!rows.length) {
            throw new Error('Metrics payload does not contain a usable per-day date map.');
        }

        releaseFreqData.metrics = payload;
        updateReleaseFreqView(rows, config);
        showToast('Release Frequency metrics payload loaded successfully', 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid metrics payload:', error);
        showToast('Invalid Release Frequency metrics payload', 'error');
        return false;
    }
}

/**
 * Load Release Frequency using /changes/v1/metrics/ssc payload directly.
 * Expects a payload containing monthly rows under "months".
 * @param {Object} payload
 * @param {Object} config
 * @param {string} [metricKey='sscChanges'] - Which monthly metric to map as releases.
 */
export function loadReleaseFreqSscMetricsFromPayload(payload, config = {}, metricKey = 'sscChanges') {
    try {
        const selectedYears = config.years || releaseFreqData.config?.years || null;
        const rows = normalizeSscMetricsPayloadToMonthlyRows(payload, selectedYears, metricKey);
        if (!rows.length) {
            throw new Error('SSC metrics payload does not contain usable monthly rows.');
        }

        releaseFreqData.metricsSsc = payload;
        updateReleaseFreqView(rows, { ...config, sscMetricKey: metricKey });
        showToast('Release Frequency metrics/ssc payload loaded successfully', 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid metrics/ssc payload:', error);
        showToast('Invalid Release Frequency metrics/ssc payload', 'error');
        return false;
    }
}

/**
 * Load Release Frequency using /metrics/release-frequency/v1 payload directly.
 */
export function loadReleaseFreqV1Payload(payload, config = {}) {
    try {
        const selectedYears = config.years || releaseFreqData.config?.years || null;
        const rows = normalizeReleaseFrequencyV1Payload(payload, selectedYears);
        if (!rows.length) {
            throw new Error('release-frequency/v1 payload does not contain usable rows.');
        }

        releaseFreqData.releaseFrequencyV1 = payload;
        updateReleaseFreqView(rows, config);
        showToast('Release Frequency v1 payload loaded successfully', 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid release-frequency/v1 payload:', error);
        showToast('Invalid Release Frequency v1 payload', 'error');
        return false;
    }
}

/**
 * Load Release Frequency rows from /metrics/release-frequency/v1/changes response buckets.
 * Expects: [{ date: 'YYYY-MM', changes: [...] }, ...]
 */
export function loadReleaseFreqV1ChangesPayload(payload, config = {}) {
    try {
        const selectedYears = config.years || releaseFreqData.config?.years || null;
        let bucketsPayload = payload;
        if (Array.isArray(payload) && payload.every(item => item && typeof item === 'object' && item.changeId)) {
            const date = config.date || config.month || config.period;
            if (!date) {
                throw new Error('When payload is a raw changes array, config.date (YYYY-MM) is required.');
            }
            bucketsPayload = [{ date, changes: payload }];
        }

        const rows = normalizeReleaseFrequencyV1ChangesBuckets(bucketsPayload, selectedYears);
        if (!rows.length) {
            throw new Error('release-frequency/v1/changes payload does not contain usable monthly buckets.');
        }

        releaseFreqData.releaseFrequencyV1Changes = bucketsPayload;
        updateReleaseFreqView(rows, config);
        showToast('Release Frequency v1/changes payload loaded successfully', 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid release-frequency/v1/changes payload:', error);
        showToast('Invalid Release Frequency v1/changes payload', 'error');
        return false;
    }
}

/**
 * Load Release Frequency using /pods/v1 payload directly.
 */
export function loadReleaseFreqPodsPayload(payload, config = {}) {
    try {
        const selectedYears = config.years || releaseFreqData.config?.years || null;
        const rows = normalizePodsV1Payload(payload, selectedYears);
        if (!rows.length) {
            throw new Error('pods/v1 payload does not contain usable pdtppy month values.');
        }

        releaseFreqData.podsV1 = payload;
        rfPodsV1TreeScopeKey = buildReleaseFreqTreeBucketKey(config);
        updateReleaseFreqView(rows, config);
        showToast('Release Frequency pods payload loaded successfully', 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid pods/v1 payload:', error);
        showToast('Invalid Release Frequency pods payload', 'error');
        return false;
    }
}

/**
 * Load Release Frequency using /pods/v1/metrics payload directly.
 */
export function loadReleaseFreqPodsMetricsPayload(payload, config = {}) {
    try {
        const selectedYears = config.years || releaseFreqData.config?.years || null;
        const rows = normalizePodsV1MetricsPayload(payload, selectedYears);
        if (!rows.length) {
            throw new Error('pods/v1/metrics payload does not contain usable pdtppy month values.');
        }

        releaseFreqData.podsV1Metrics = payload;
        rfPodsV1MetricsTreeScopeKey = buildReleaseFreqTreeBucketKey(config);
        updateReleaseFreqView(rows, config);
        showToast('Release Frequency pods metrics payload loaded successfully', 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid pods/v1/metrics payload:', error);
        showToast('Invalid Release Frequency pods metrics payload', 'error');
        return false;
    }
}

/**
 * Load Release Frequency using /pods/v1/{podId} payload directly.
 * This endpoint returns a single pod object with metrics.pdtppy.values.
 */
export function loadReleaseFreqPodPayload(payload, config = {}) {
    try {
        const selectedYears = config.years || releaseFreqData.config?.years || null;
        const rows = normalizePodsV1MetricsPayload(payload, selectedYears);
        if (!rows.length) {
            throw new Error('pods/v1/{podId} payload does not contain usable pdtppy month values.');
        }

        const resolvedPodId = String(payload?.podId ?? config?.podId ?? 'unknown');
        const podScopeKey = buildReleaseFreqTreeBucketKey({
            ...config,
            years: selectedYears
        });
        if (!releaseFreqData.podV1ById || typeof releaseFreqData.podV1ById !== 'object') {
            releaseFreqData.podV1ById = {};
        }
        releaseFreqData.podV1ById[resolvedPodId] = payload;
        rfPodV1ByIdTreeScopeKeys.set(resolvedPodId, podScopeKey);

        updateReleaseFreqView(rows, config);
        showToast(`Release Frequency pod payload loaded (${resolvedPodId})`, 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid pods/v1/{podId} payload:', error);
        showToast('Invalid Release Frequency pod payload', 'error');
        return false;
    }
}

/**
 * Load and cache /pods/v1/{podId}/members payload.
 * Optionally apply the derived headcount to current Release Frequency rows.
 */
export function loadReleaseFreqPodMembersPayload(payload, config = {}) {
    try {
        const members = extractPodMembersArray(payload);
        if (!members.length) {
            throw new Error('pods/v1/{podId}/members payload does not contain members.');
        }

        const resolvedPodId = String(config?.podId ?? 'unknown');
        if (!releaseFreqData.podMembersById || typeof releaseFreqData.podMembersById !== 'object') {
            releaseFreqData.podMembersById = {};
        }
        releaseFreqData.podMembersById[resolvedPodId] = payload;

        if (config.applyToCurrent === true && Array.isArray(releaseFreqData.months) && releaseFreqData.months.length > 0) {
            const rows = applyMembersHeadcountToRows(releaseFreqData.months, payload);
            if (rows.length > 0) {
                updateReleaseFreqView(rows, config);
            }
        }

        showToast(`Pod members loaded (${resolvedPodId})`, 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid pods/v1/{podId}/members payload:', error);
        showToast('Invalid pod members payload', 'error');
        return false;
    }
}

/**
 * Load Release Frequency using /pods/v1/{podId}/changes payload directly.
 * @param {Array<Object>} payload - raw changes array
 * @param {Object} config
 * @param {string|number} [config.podId]
 * @param {string} [config.afterDateTime]
 * @param {string} [config.beforeDateTime]
 */
export function loadReleaseFreqPodChangesPayload(payload, config = {}) {
    try {
        if (!Array.isArray(payload)) {
            throw new Error('pods/v1/{podId}/changes payload must be an array of changes.');
        }
        let rows = normalizeReleaseFrequencyRows(payload);
        if (config.members) {
            rows = applyMembersHeadcountToRows(rows, config.members);
        }
        if (!rows.length) {
            throw new Error('pods/v1/{podId}/changes payload does not contain usable monthly rows.');
        }

        const resolvedPodId = String(config?.podId ?? 'unknown');
        if (!releaseFreqData.podChangesById || typeof releaseFreqData.podChangesById !== 'object') {
            releaseFreqData.podChangesById = {};
        }
        releaseFreqData.podChangesById[resolvedPodId] = {
            query: {
                podId: resolvedPodId,
                afterDateTime: config?.afterDateTime || null,
                beforeDateTime: config?.beforeDateTime || null,
                fields: Array.isArray(config?.fields) ? config.fields : []
            },
            changes: payload
        };
        if (config.members) {
            if (!releaseFreqData.podMembersById || typeof releaseFreqData.podMembersById !== 'object') {
                releaseFreqData.podMembersById = {};
            }
            releaseFreqData.podMembersById[resolvedPodId] = config.members;
        }

        updateReleaseFreqView(rows, config);
        showToast(`Release Frequency pod changes payload loaded (${resolvedPodId})`, 'success');
        return true;
    } catch (error) {
        console.error('[ReleaseFreq] Invalid pods/v1/{podId}/changes payload:', error);
        showToast('Invalid Release Frequency pod changes payload', 'error');
        return false;
    }
}

/**
 * Fetch one month of /metrics/release-frequency/v1/changes and cache it.
 * @param {string} date - YYYY-MM
 * @param {Array<string>} fields
 */
export async function fetchReleaseFreqV1ChangesByMonth(date, fields = []) {
    try {
        const config = releaseFreqData.config || {};
        const cacheKey = buildReleaseFreqV1ChangesMonthCacheKey(config, date, fields);
        const bucket = {
            date,
            changes: await cachedCall(
                cacheKey,
                () => fetchReleaseFrequencyV1ChangesByDate(config, date, fields),
                { clone: true }
            )
        };

        const existing = Array.isArray(releaseFreqData.releaseFrequencyV1Changes)
            ? [...releaseFreqData.releaseFrequencyV1Changes]
            : [];
        const filtered = existing.filter(item => item?.date !== date);
        filtered.push(bucket);
        filtered.sort((a, b) => String(a.date).localeCompare(String(b.date)));
        releaseFreqData.releaseFrequencyV1Changes = filtered;
        showToast(`RF changes loaded for ${date}`, 'success');
        return bucket;
    } catch (error) {
        console.error(`[ReleaseFreq] Failed to load RF changes for ${date}:`, error);
        showToast(`Failed to load RF changes for ${date}`, 'error');
        throw error;
    }
}

/**
 * Fetch a specific change detail and cache it in releaseFreqData.changeDetails.
 * Useful for debugging metric edge-cases using /changes/v1/{changeId}.
 */
export async function fetchReleaseFreqChangeById(changeId) {
    try {
        if (!releaseFreqData.changeDetails || typeof releaseFreqData.changeDetails !== 'object') {
            releaseFreqData.changeDetails = {};
        }
        const cachedDetail = releaseFreqData.changeDetails[changeId];
        if (cachedDetail) return cachedDetail;

        const detail = await cachedCall(
            `manual:change:${changeId}`,
            () => fetchChangeById(changeId),
            { clone: true }
        );
        releaseFreqData.changeDetails[changeId] = detail;
        showToast(`Change ${changeId} loaded`, 'success');
        return detail;
    } catch (error) {
        console.error(`[ReleaseFreq] Failed to load change ${changeId}:`, error);
        showToast(`Failed to load change ${changeId}`, 'error');
        throw error;
    }
}

/**
 * Fetch one pod from /pods/v1/{podId}, cache it and return monthly RF rows.
 * Useful for validating BU-level RF against one specific pod.
 */
export async function fetchReleaseFreqPodById(podId, options = {}) {
    try {
        const selectedYears = normalizeYearsForArray(options.years || releaseFreqData.config?.years);
        const keyYears = selectedYears.join(',');
        const keyMonths = Number.isFinite(options.lastMonthsToIncludeInMetrics)
            ? options.lastMonthsToIncludeInMetrics
            : '';
        const payload = await cachedCall(
            `manual:pod-v1:${podId}:${keyYears}:${keyMonths}`,
            () => fetchPodV1ById(podId, options),
            { clone: true }
        );
        const rows = normalizePodsV1MetricsPayload(payload, selectedYears);

        if (!releaseFreqData.podV1ById || typeof releaseFreqData.podV1ById !== 'object') {
            releaseFreqData.podV1ById = {};
        }
        const resolvedPodId = String(payload?.podId ?? podId);
        releaseFreqData.podV1ById[resolvedPodId] = payload;
        rfPodV1ByIdTreeScopeKeys.set(
            resolvedPodId,
            buildReleaseFreqTreeBucketKey({
                ...options,
                years: selectedYears
            })
        );

        showToast(`Pod ${resolvedPodId} loaded from API`, 'success');
        return { podId: resolvedPodId, payload, rows };
    } catch (error) {
        console.error(`[ReleaseFreq] Failed to load pod ${podId}:`, error);
        showToast(`Failed to load pod ${podId}`, 'error');
        throw error;
    }
}

/**
 * Fetch /pods/v1/{podId}/changes and cache the response.
 * Returns both raw payload and normalized monthly rows.
 */
export async function fetchReleaseFreqPodChangesById(podId, options = {}) {
    try {
        const normalizedYears = normalizeYearsForArray(options.years || releaseFreqData.config?.years || []);
        const normalizedFields = normalizeChangeFields(options.fields);
        const config = { years: normalizedYears };
        const keyYears = normalizedYears.join(',');
        const keyFields = normalizedFields.join(',');
        const changesCacheKey = [
            'manual:pod-v1-changes',
            String(podId),
            keyYears,
            options.afterDateTime || '',
            options.beforeDateTime || '',
            keyFields
        ].join(':');

        const changesPromise = cachedCall(
            changesCacheKey,
            () => fetchPodV1ChangesById(podId, config, {
                afterDateTime: options.afterDateTime,
                beforeDateTime: options.beforeDateTime,
                fields: normalizedFields
            }),
            { clone: true }
        );
        const membersPromise = options.includeMembersHeadcount === false
            ? Promise.resolve(null)
            : cachedCall(
                `manual:pod-v1-members:${podId}`,
                () => fetchPodV1MembersById(podId),
                { clone: true }
            ).catch(err => {
                console.warn(`[ReleaseFreq] /pods/v1/{podId}/members failed for ${podId}:`, err);
                return null;
            });

        const [result, membersPayload] = await Promise.all([changesPromise, membersPromise]);

        let rows = normalizeReleaseFrequencyRows(result.changes);
        if (membersPayload) {
            rows = applyMembersHeadcountToRows(rows, membersPayload);
        }
        const resolvedPodId = String(result?.query?.podId ?? podId);
        if (!releaseFreqData.podChangesById || typeof releaseFreqData.podChangesById !== 'object') {
            releaseFreqData.podChangesById = {};
        }
        releaseFreqData.podChangesById[resolvedPodId] = result;
        if (membersPayload) {
            if (!releaseFreqData.podMembersById || typeof releaseFreqData.podMembersById !== 'object') {
                releaseFreqData.podMembersById = {};
            }
            releaseFreqData.podMembersById[resolvedPodId] = membersPayload;
        }

        showToast(`Pod changes ${resolvedPodId} loaded from API`, 'success');
        return { podId: resolvedPodId, ...result, members: membersPayload, rows };
    } catch (error) {
        console.error(`[ReleaseFreq] Failed to load pod changes ${podId}:`, error);
        showToast(`Failed to load pod changes ${podId}`, 'error');
        throw error;
    }
}

/**
 * Fetch /pods/v1/{podId}/members and cache it.
 */
export async function fetchReleaseFreqPodMembersById(podId) {
    try {
        const resolvedPodId = String(podId);
        if (!releaseFreqData.podMembersById || typeof releaseFreqData.podMembersById !== 'object') {
            releaseFreqData.podMembersById = {};
        }
        const cachedPayload = releaseFreqData.podMembersById[resolvedPodId];
        if (cachedPayload) {
            const cachedMembers = extractPodMembersArray(cachedPayload);
            return { podId: resolvedPodId, members: cachedMembers, headcount: cachedMembers.length, payload: cachedPayload };
        }

        const payload = await cachedCall(
            `manual:pod-v1-members:${resolvedPodId}`,
            () => fetchPodV1MembersById(resolvedPodId),
            { clone: true }
        );
        const members = extractPodMembersArray(payload);
        releaseFreqData.podMembersById[resolvedPodId] = payload;

        showToast(`Pod members ${resolvedPodId} loaded from API`, 'success');
        return { podId: resolvedPodId, members, headcount: members.length, payload };
    } catch (error) {
        console.error(`[ReleaseFreq] Failed to load pod members ${podId}:`, error);
        showToast(`Failed to load pod members ${podId}`, 'error');
        throw error;
    }
}

/**
 * Generate sample data based on the HEET dashboard screenshots
 * Will be replaced with actual API integration
 */
function generateSampleData(years, okrTarget) {
    // Real data from the screenshots
    const realData = {
        2024: [
            { month: 'Mar 2024', rf: 260, releases: null, headcount: null, calDays: 31 },
            { month: 'Apr 2024', rf: 251.2, releases: null, headcount: null, calDays: 30 },
            { month: 'May 2024', rf: 280, releases: 35443, headcount: 14874, calDays: 31 },
            { month: 'Jun 2024', rf: 266.9, releases: null, headcount: null, calDays: 30 },
            { month: 'Jul 2024', rf: 269.5, releases: null, headcount: null, calDays: 31 },
            { month: 'Aug 2024', rf: 274.4, releases: null, headcount: null, calDays: 31 },
            { month: 'Sep 2024', rf: 268.7, releases: null, headcount: null, calDays: 30 },
            { month: 'Oct 2024', rf: 265.3, releases: null, headcount: null, calDays: 31 },
            { month: 'Nov 2024', rf: 321, releases: 43003, headcount: 16290, calDays: 30 },
            { month: 'Dec 2024', rf: 209, releases: 28229, headcount: 15864, calDays: 31, ytdRF: 268.7, change: -112 }
        ],
        2025: [
            { month: 'Jan 2025', rf: 256, releases: 34677, headcount: 15908, calDays: 31, ytdRF: 256.7, change: 47 },
            { month: 'Feb 2025', rf: 275, releases: 33875, headcount: 16044, calDays: 28, ytdRF: 265.3, change: 19 },
            { month: 'Mar 2025', rf: 312, releases: 42906, headcount: 16174, calDays: 31, ytdRF: 281.7, change: 37 },
            { month: 'Apr 2025', rf: 292, releases: 39146, headcount: 16292, calDays: 30, ytdRF: 284.4, change: -20 },
            { month: 'May 2025', rf: 318, releases: 44299, headcount: 16366, calDays: 31, ytdRF: 291.5, change: 26 },
            { month: 'Jun 2025', rf: 333, releases: 45273, headcount: 16535, calDays: 30, ytdRF: 298.6, change: 15 },
            { month: 'Jul 2025', rf: 328, releases: 46979, headcount: 16864, calDays: 31, ytdRF: 303, change: -5 },
            { month: 'Aug 2025', rf: 332, releases: 47923, headcount: 16978, calDays: 31, ytdRF: 306.9, change: 4 },
            { month: 'Sep 2025', rf: 367, releases: 51593, headcount: 17103, calDays: 30, ytdRF: 313.8, change: 35 },
            { month: 'Oct 2025', rf: 310, releases: 45431, headcount: 17244, calDays: 31, ytdRF: 313.4, change: -57 },
            { month: 'Nov 2025', rf: 365, releases: 51235, headcount: 17070, calDays: 30, ytdRF: 318.2, change: 55 },
            { month: 'Dec 2025', rf: 255, releases: 36216, headcount: 16665, calDays: 31, ytdRF: 312.9, change: -110 }
        ],
        2026: [
            { month: 'Jan 2026', rf: 307, releases: 42874, headcount: 16415, calDays: 31, ytdRF: 307.5, change: 52 },
            { month: 'Feb 2026', rf: 316, releases: 16879, headcount: 16244, calDays: 12, ytdRF: 310.6, change: 9 }
        ]
    };

    let result = [];
    years.forEach(year => {
        const yearNum = parseInt(year);
        if (realData[yearNum]) {
            result = result.concat(realData[yearNum]);
        }
    });

    return result;
}

/**
 * Update KPI cards with latest data
 */
function updateKPICards(data, okrTarget) {
    if (!data || data.length === 0) return;

    const latest = data[data.length - 1];
    const latestRF = [...data].reverse().find(row => row.rf !== null && row.rf !== undefined) || latest;
    const latestYTD = [...data].reverse().find(row => row.ytdRF !== null && row.ytdRF !== undefined) || latest;
    const latestVolume = [...data].reverse().find(row => row.releases !== null && row.releases !== undefined) || latest;

    // Current RF
    const rfEl = document.getElementById('rfCurrentRF');
    if (rfEl) rfEl.textContent = latestRF.rf ?? '--';

    const rfMonthEl = document.getElementById('rfCurrentMonth');
    if (rfMonthEl) rfMonthEl.textContent = latestRF.month;

    // Trend for current
    const rfTrend = document.getElementById('rfCurrentTrend');
    if (rfTrend && latestRF.change !== undefined && latestRF.change !== null) {
        const isUp = latestRF.change > 0;
        rfTrend.className = `rf-kpi-trend ${isUp ? 'up' : 'down'}`;
        rfTrend.querySelector('span').textContent = `${isUp ? '+' : ''}${latestRF.change}`;
    }

    // YTD RF
    const ytdEl = document.getElementById('rfYTDValue');
    if (ytdEl) ytdEl.textContent = latestYTD.ytdRF ?? '--';

    // YTD Trend
    const ytdTrend = document.getElementById('rfYTDTrend');
    if (ytdTrend && latestYTD.ytdRF !== null && latestYTD.ytdRF !== undefined) {
        const ytdDiff = ((latestYTD.ytdRF - okrTarget) / okrTarget * 100).toFixed(1);
        const isAbove = latestYTD.ytdRF >= okrTarget;
        ytdTrend.className = `rf-kpi-trend ${isAbove ? 'up' : 'down'}`;
        ytdTrend.querySelector('span').textContent = `${ytdDiff}%`;
    }

    // OKR Target
    const okrEl = document.getElementById('rfOKRValue');
    if (okrEl) okrEl.textContent = okrTarget;

    const okrStatus = document.getElementById('rfOKRStatus');
    if (okrStatus && latestYTD.ytdRF !== null && latestYTD.ytdRF !== undefined) {
        okrStatus.textContent = latestYTD.ytdRF >= okrTarget ? 'Target Met!' : 'In Progress';
    }

    // OKR Trend
    const okrTrend = document.getElementById('rfOKRTrend');
    if (okrTrend && latestYTD.ytdRF !== null && latestYTD.ytdRF !== undefined) {
        const diff = (latestYTD.ytdRF - okrTarget).toFixed(1);
        const isAbove = latestYTD.ytdRF >= okrTarget;
        okrTrend.className = `rf-kpi-trend ${isAbove ? 'up' : 'down'}`;
        okrTrend.querySelector('span').textContent = `${isAbove ? '+' : ''}${diff}`;
    }

    // Total Releases & Headcount
    const releasesEl = document.getElementById('rfTotalReleases');
    if (releasesEl && latestVolume.releases !== null && latestVolume.releases !== undefined) {
        releasesEl.textContent = latestVolume.releases.toLocaleString();
    }

    const headcountEl = document.getElementById('rfHeadcount');
    if (headcountEl && latestVolume.headcount !== null && latestVolume.headcount !== undefined) {
        headcountEl.textContent = `Headcount: ${latestVolume.headcount.toLocaleString()}`;
    }
}

/**
 * Update OKR progress bar
 */
function updateOKRProgress(data, okrTarget) {
    const latest = [...data].reverse().find(row => row.ytdRF !== null && row.ytdRF !== undefined);
    if (!latest) return;

    const percent = Math.min((latest.ytdRF / okrTarget) * 100, 120);
    const fillEl = document.getElementById('rfOKRFill');
    const percentEl = document.getElementById('rfOKRPercent');
    const midLabel = document.getElementById('rfOKRMidLabel');
    const targetLabel = document.getElementById('rfOKRTargetLabel');

    if (fillEl) {
        fillEl.style.width = `${Math.min(percent, 100)}%`;
        fillEl.className = `rf-okr-fill ${percent >= 100 ? 'exceeded' : percent >= 90 ? 'close' : ''}`;
    }
    if (percentEl) percentEl.textContent = `${percent.toFixed(1)}% of target`;
    if (midLabel) midLabel.textContent = (okrTarget / 2).toFixed(1);
    if (targetLabel) targetLabel.textContent = okrTarget;
}

/**
 * Render all charts
 */
function renderCharts(data, okrTarget, years) {
    renderYTDChart(data, okrTarget, years);
    renderMonthlyChart(data);
    renderReleasesHeadcountChart(data);
    renderYoYChart(data, years);
}

/**
 * Render YTD trend chart
 */
function renderYTDChart(data, okrTarget, years) {
    const canvas = document.getElementById('rfYTDChart');
    if (!canvas) return;

    if (rfCharts.ytd) rfCharts.ytd.destroy();

    const ctx = canvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    // Group data by year
    const datasets = [];
    const yearColors = {
        2024: { line: '#9CA3AF', bg: 'rgba(156,163,175,0.1)' },
        2025: { line: '#6B7280', bg: 'rgba(107,114,128,0.1)' },
        2026: { line: '#111827', bg: 'rgba(17,24,39,0.1)' }
    };

    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    years.forEach(year => {
        const yearNum = parseInt(year);
        const yearData = data.filter(d => d.month.includes(year));

        // Map to month index
        const monthData = new Array(12).fill(null);
        yearData.forEach(d => {
            const monthIdx = monthLabels.findIndex(m => d.month.startsWith(m));
            if (monthIdx >= 0) monthData[monthIdx] = d.ytdRF ?? null;
        });

        const color = yearColors[yearNum] || { line: '#3B82F6', bg: 'rgba(59,130,246,0.1)' };
        datasets.push({
            label: `${year} YTD`,
            data: monthData,
            borderColor: yearNum === 2026 ? (isDark ? '#fff' : '#111') : color.line,
            backgroundColor: color.bg,
            borderWidth: yearNum === 2026 ? 3 : 2,
            pointRadius: yearNum === 2026 ? 5 : 3,
            pointBackgroundColor: yearNum === 2026 ? (isDark ? '#fff' : '#111') : color.line,
            tension: 0.3,
            fill: false
        });
    });

    // OKR Target line
    datasets.push({
        label: 'OKR Target',
        data: new Array(12).fill(okrTarget),
        borderColor: '#DB0011',
        borderWidth: 2,
        borderDash: [8, 4],
        pointRadius: 0,
        fill: false
    });

    // Monthly RF (dashed teal line) from most recent year data
    const recentYear = years[years.length - 1];
    const recentData = data.filter(d => d.month.includes(recentYear));
    const monthlyRF = new Array(12).fill(null);
    recentData.forEach(d => {
        const monthIdx = monthLabels.findIndex(m => d.month.startsWith(m));
        if (monthIdx >= 0) monthlyRF[monthIdx] = d.rf;
    });

    datasets.push({
        label: 'Release Frequency Monthly',
        data: monthlyRF,
        borderColor: '#14B8A6',
        borderWidth: 2,
        borderDash: [5, 5],
        pointRadius: 0,
        tension: 0.4,
        fill: false
    });

    rfCharts.ytd = new Chart(ctx, {
        type: 'line',
        data: { labels: monthLabels, datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: isDark ? '#D1D5DB' : '#374151',
                        usePointStyle: true,
                        padding: 20
                    }
                },
                tooltip: {
                    backgroundColor: isDark ? '#1F2937' : '#fff',
                    titleColor: isDark ? '#F9FAFB' : '#111827',
                    bodyColor: isDark ? '#D1D5DB' : '#4B5563',
                    borderColor: isDark ? '#374151' : '#E5E7EB',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8
                }
            },
            scales: {
                y: {
                    min: 200,
                    max: 380,
                    grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280' },
                    title: {
                        display: true,
                        text: 'Release Frequency YTD',
                        color: isDark ? '#9CA3AF' : '#6B7280'
                    }
                },
                x: {
                    grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280' }
                }
            }
        }
    });
}

/**
 * Render monthly bar chart
 */
function renderMonthlyChart(data) {
    const canvas = document.getElementById('rfMonthlyChart');
    if (!canvas) return;

    if (rfCharts.monthly) rfCharts.monthly.destroy();

    const ctx = canvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    const labels = data.map(d => d.month);
    const values = data.map(d => d.rf);
    const colors = values.map(v => v >= 300 ? '#059669' : v >= 250 ? '#F59E0B' : '#EF4444');

    rfCharts.monthly = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Release Frequency',
                data: values,
                backgroundColor: colors.map(c => c + '33'),
                borderColor: colors,
                borderWidth: 2,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: isDark ? '#1F2937' : '#fff',
                    titleColor: isDark ? '#F9FAFB' : '#111827',
                    bodyColor: isDark ? '#D1D5DB' : '#4B5563',
                    borderColor: isDark ? '#374151' : '#E5E7EB',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8
                }
            },
            scales: {
                y: {
                    beginAtZero: false,
                    min: 150,
                    grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280' }
                },
                x: {
                    grid: { display: false },
                    ticks: {
                        color: isDark ? '#9CA3AF' : '#6B7280',
                        maxRotation: 45,
                        minRotation: 45
                    }
                }
            }
        }
    });
}

/**
 * Render releases vs headcount dual axis chart
 */
function renderReleasesHeadcountChart(data) {
    const canvas = document.getElementById('rfReleasesHeadcountChart');
    if (!canvas) return;

    if (rfCharts.releasesHeadcount) rfCharts.releasesHeadcount.destroy();

    const ctx = canvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    const withData = data.filter(d =>
        d.releases !== null && d.releases !== undefined &&
        d.headcount !== null && d.headcount !== undefined
    );
    const labels = withData.map(d => d.month);

    rfCharts.releasesHeadcount = new Chart(ctx, {
        type: 'line',
        data: {
            labels,
            datasets: [
                {
                    label: 'Releases',
                    data: withData.map(d => d.releases),
                    borderColor: '#3B82F6',
                    backgroundColor: 'rgba(59,130,246,0.1)',
                    borderWidth: 2,
                    tension: 0.3,
                    yAxisID: 'y',
                    fill: true
                },
                {
                    label: 'Headcount',
                    data: withData.map(d => d.headcount),
                    borderColor: '#DB0011',
                    backgroundColor: 'rgba(219,0,17,0.05)',
                    borderWidth: 2,
                    borderDash: [5, 5],
                    tension: 0.3,
                    yAxisID: 'y1',
                    fill: false
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: isDark ? '#D1D5DB' : '#374151', usePointStyle: true, padding: 20 }
                },
                tooltip: {
                    backgroundColor: isDark ? '#1F2937' : '#fff',
                    titleColor: isDark ? '#F9FAFB' : '#111827',
                    bodyColor: isDark ? '#D1D5DB' : '#4B5563',
                    borderColor: isDark ? '#374151' : '#E5E7EB',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: ${context.parsed.y.toLocaleString()}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    position: 'left',
                    grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280', callback: v => (v / 1000).toFixed(0) + 'K' },
                    title: { display: true, text: 'Releases', color: '#3B82F6' }
                },
                y1: {
                    type: 'linear',
                    position: 'right',
                    grid: { drawOnChartArea: false },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280', callback: v => (v / 1000).toFixed(1) + 'K' },
                    title: { display: true, text: 'Headcount', color: '#DB0011' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280', maxRotation: 45, minRotation: 45 }
                }
            }
        }
    });
}

/**
 * Render year over year comparison chart
 */
function renderYoYChart(data, years) {
    const canvas = document.getElementById('rfYoYChart');
    if (!canvas) return;

    if (rfCharts.yoy) rfCharts.yoy.destroy();

    const ctx = canvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const yearColors = ['#9CA3AF', '#3B82F6', '#059669', '#F59E0B'];

    const datasets = years.map((year, i) => {
        const yearData = data.filter(d => d.month.includes(year));
        const monthData = new Array(12).fill(null);
        yearData.forEach(d => {
            const monthIdx = monthLabels.findIndex(m => d.month.startsWith(m));
            if (monthIdx >= 0) monthData[monthIdx] = d.rf;
        });

        return {
            label: year,
            data: monthData,
            borderColor: yearColors[i] || '#6B7280',
            backgroundColor: (yearColors[i] || '#6B7280') + '22',
            borderWidth: 2,
            tension: 0.3,
            fill: false,
            pointRadius: 4,
            pointBackgroundColor: yearColors[i] || '#6B7280'
        };
    });

    rfCharts.yoy = new Chart(ctx, {
        type: 'line',
        data: { labels: monthLabels, datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: isDark ? '#D1D5DB' : '#374151', usePointStyle: true, padding: 20 }
                },
                tooltip: {
                    backgroundColor: isDark ? '#1F2937' : '#fff',
                    titleColor: isDark ? '#F9FAFB' : '#111827',
                    bodyColor: isDark ? '#D1D5DB' : '#4B5563',
                    borderColor: isDark ? '#374151' : '#E5E7EB',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8
                }
            },
            scales: {
                y: {
                    min: 150,
                    grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280' },
                    title: { display: true, text: 'Release Frequency', color: isDark ? '#9CA3AF' : '#6B7280' }
                },
                x: {
                    grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280' }
                }
            }
        }
    });
}

/**
 * Render data table
 */
function renderDataTable(data, okrTarget) {
    const tbody = document.getElementById('rfDataTable');
    if (!tbody) return;

    // Reverse to show most recent first
    const sortedData = [...data].reverse();

    tbody.innerHTML = sortedData.map((row, index) => {
        const changeClass = row.change > 0 ? 'rf-change-up' : row.change < 0 ? 'rf-change-down' : '';
        const changeText = row.change !== undefined && row.change !== null
            ? `<span class="${changeClass}">${row.change > 0 ? '+' : ''}${row.change}</span>`
            : '--';

        const ytdVsTarget = row.ytdRF
            ? ((row.ytdRF - okrTarget) / okrTarget * 100).toFixed(1)
            : null;
        const ytdClass = ytdVsTarget !== null ? (parseFloat(ytdVsTarget) >= 0 ? 'rf-change-up' : 'rf-change-down') : '';
        const ytdText = ytdVsTarget !== null
            ? `<span class="${ytdClass}">${parseFloat(ytdVsTarget) >= 0 ? '+' : ''}${ytdVsTarget}%</span>`
            : '--';

        // Year separator detection
        const isYearBoundary = index > 0 && !sortedData[index].month.includes(sortedData[index - 1].month.split(' ')[1]);
        const separator = isYearBoundary ? ' class="rf-year-separator"' : '';

        return `<tr${separator}>
            <td><strong>${row.month}</strong></td>
            <td>${row.rf ?? '--'}</td>
            <td>${changeText}</td>
            <td>${row.calDays}</td>
            <td>${row.releases !== null && row.releases !== undefined ? row.releases.toLocaleString() : '--'}</td>
            <td>${row.headcount !== null && row.headcount !== undefined ? row.headcount.toLocaleString() : '--'}</td>
            <td>${row.ytdRF ?? '--'}</td>
            <td>${ytdText}</td>
        </tr>`;
    }).join('');
}

/**
 * Toggle between YTD and Monthly chart views
 */
export function toggleRFChart(view) {
    document.querySelectorAll('.rf-chart-toggle').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.chart === view);
    });

    // For now both views use the same chart - can be expanded later
    if (releaseFreqData.months.length > 0) {
        if (view === 'ytd') {
            renderYTDChart(releaseFreqData.months, releaseFreqData.config.okrTarget, releaseFreqData.config.years);
        } else {
            // Monthly view - show only RF values
            renderMonthlyViewChart(releaseFreqData.months);
        }
    }
}

/**
 * Render monthly-only view on the main chart
 */
function renderMonthlyViewChart(data) {
    const canvas = document.getElementById('rfYTDChart');
    if (!canvas) return;

    if (rfCharts.ytd) rfCharts.ytd.destroy();

    const ctx = canvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    const labels = data.map(d => d.month);
    const values = data.map(d => d.rf);

    rfCharts.ytd = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Release Frequency',
                data: values,
                backgroundColor: values.map(v =>
                    v >= 350 ? 'rgba(5,150,105,0.3)' :
                    v >= 300 ? 'rgba(59,130,246,0.3)' :
                    v >= 250 ? 'rgba(245,158,11,0.3)' :
                    'rgba(239,68,68,0.3)'
                ),
                borderColor: values.map(v =>
                    v >= 350 ? '#059669' :
                    v >= 300 ? '#3B82F6' :
                    v >= 250 ? '#F59E0B' :
                    '#EF4444'
                ),
                borderWidth: 2,
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: isDark ? '#1F2937' : '#fff',
                    titleColor: isDark ? '#F9FAFB' : '#111827',
                    bodyColor: isDark ? '#D1D5DB' : '#4B5563',
                    borderColor: isDark ? '#374151' : '#E5E7EB',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8
                }
            },
            scales: {
                y: {
                    beginAtZero: false,
                    min: 150,
                    grid: { color: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)' },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280' },
                    title: { display: true, text: 'Release Frequency', color: isDark ? '#9CA3AF' : '#6B7280' }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: isDark ? '#9CA3AF' : '#6B7280', maxRotation: 45, minRotation: 45 }
                }
            }
        }
    });
}

/**
 * Export Release Frequency data as CSV
 */
export function exportReleaseFreqCSV() {
    if (!releaseFreqData.months || releaseFreqData.months.length === 0) {
        showToast('No data to export. Load data first.', 'error');
        return;
    }

    const headers = ['Month', 'Release Frequency', 'Change', 'Calendar Days', 'Releases', 'Headcount', 'YTD Release Frequency'];
    const rows = releaseFreqData.months.map(d => [
        d.month,
        d.rf ?? '',
        d.change ?? '',
        d.calDays,
        d.releases ?? '',
        d.headcount ?? '',
        d.ytdRF ?? ''
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `release_frequency_${releaseFreqData.config.buCode}_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    showToast('CSV exported successfully', 'success');
}

/**
 * Export Release Frequency data as PPTX
 */
export async function generateReleaseFreqPPTX() {
    const rows = releaseFreqData.months || [];
    const config = releaseFreqData.config || {};

    if (!rows.length) {
        showToast('No data to export. Load data first.', 'error');
        return;
    }

    const slideSafe = (slide) => ({
        addText: typeof slide?.addText === 'function'
            ? (...args) => slide.addText(...args)
            : () => {},
        addShape: typeof slide?.addShape === 'function'
            ? (...args) => slide.addShape(...args)
            : () => {},
        addTable: typeof slide?.addTable === 'function'
            ? (...args) => slide.addTable(...args)
            : () => {},
        addChart: typeof slide?.addChart === 'function'
            ? (...args) => slide.addChart(...args)
            : () => {},
    });

    const getSortedRows = (sourceRows) => {
        const monthIndex = {
            Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
            Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11
        };
        const normalized = Array.isArray(sourceRows) ? [...sourceRows] : [];

        return normalized.sort((a, b) => {
            const aYear = Number(a?.year ?? NaN);
            const bYear = Number(b?.year ?? NaN);
            const aMonth = Number(a?.monthIdx ?? NaN);
            const bMonth = Number(b?.monthIdx ?? NaN);

            if (Number.isFinite(aYear) && Number.isFinite(bYear) && aYear !== bYear) {
                return aYear - bYear;
            }

            if (Number.isFinite(aMonth) && Number.isFinite(bMonth) && aMonth !== bMonth) {
                return aMonth - bMonth;
            }

            const parseMonth = (row) => {
                const raw = String(row?.month || '');
                const parts = raw.split(' ');
                const month = monthIndex[parts[0]];
                const year = Number(parts[1]);
                if (Number.isFinite(month) && Number.isFinite(year)) {
                    return year * 12 + month;
                }
                return Number.NaN;
            };

            const aSeq = parseMonth(a);
            const bSeq = parseMonth(b);
            if (Number.isFinite(aSeq) && Number.isFinite(bSeq)) {
                return aSeq - bSeq;
            }
            return 0;
        });
    };

    const toSafeNumber = (value) => Number(value);
    const safePercent = (value, digits = 1) => {
        if (!Number.isFinite(value)) return '--';
        return `${Number(value).toFixed(digits)}%`;
    };
    const signed = (value, digits = 1) => {
        if (!Number.isFinite(value)) return '--';
        return `${value >= 0 ? '+' : ''}${Number(value).toFixed(digits)}`;
    };
    const average = (values) => {
        const numbers = values.filter(Number.isFinite);
        if (!numbers.length) return null;
        return numbers.reduce((acc, value) => acc + value, 0) / numbers.length;
    };
    const stdDev = (values) => {
        const numbers = values.filter(Number.isFinite);
        if (!numbers.length) return null;
        const mean = average(numbers);
        if (mean === null) return null;
        const variance = numbers.reduce((acc, value) => acc + Math.pow(value - mean, 2), 0) / numbers.length;
        return Math.sqrt(variance);
    };
    const parseMonthYear = (monthLabel) => {
        const parts = String(monthLabel || '').split(' ');
        if (parts.length !== 2) return null;
        const monthIndex = {
            Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
            Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11
        };
        const month = monthIndex[parts[0]];
        const year = Number(parts[1]);
        if (!Number.isFinite(month) || !Number.isFinite(year)) return null;
        return { year, month };
    };
    const formatMonthAdd = (monthLabel, offsetMonths = 1) => {
        const parsed = parseMonthYear(monthLabel);
        if (!parsed) return '';
        const base = new Date(Date.UTC(parsed.year, parsed.month, 1));
        base.setUTCMonth(base.getUTCMonth() + offsetMonths);
        const y = base.getUTCFullYear();
        const monthIdx = base.getUTCMonth();
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
            'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${monthNames[monthIdx]} ${y}`;
    };
    const calculateLinearTrend = (values) => {
        const points = values
            .map((value, index) => ({ index, value: Number(value) }))
            .filter(point => Number.isFinite(point.value));
        if (points.length < 2) return null;

        const n = points.length;
        const sums = points.reduce((acc, point) => ({
            x: acc.x + point.index,
            y: acc.y + point.value,
            xy: acc.xy + (point.index * point.value),
            xx: acc.xx + (point.index * point.index)
        }), { x: 0, y: 0, xy: 0, xx: 0 });

        const denominator = n * sums.xx - (sums.x * sums.x);
        if (!Number.isFinite(denominator) || denominator === 0) {
            return null;
        }

        const slope = (n * sums.xy - (sums.x * sums.y)) / denominator;
        const intercept = (sums.y - (slope * sums.x)) / n;
        return { slope, intercept };
    };
    const rollingAverage = (values, windowSize = 3) => values.map((_, index, array) => {
        const start = Math.max(0, index - windowSize + 1);
        const window = array.slice(start, index + 1).filter(Number.isFinite);
        return window.length ? window.reduce((acc, value) => acc + value, 0) / window.length : null;
    });

    const addHeaderBand = (target, title, subtitle, accentColor = C_THEME.red) => {
        const s = slideSafe(target);
        s.addShape(SHAPE.RECTANGLE, { x: 0, y: 0, w: 13.333, h: 1.05, fill: { color: C_THEME.navy } });
        s.addShape(SHAPE.RECTANGLE, { x: 0, y: 0, w: 13.333, h: 0.08, fill: { color: accentColor } });
        s.addShape(SHAPE.RECTANGLE, { x: 0, y: 0, w: 0.12, h: 1.05, fill: { color: accentColor } });
        s.addText(title, {
            x: 0.5,
            y: 0.18,
            w: 12.2,
            h: 0.45,
            color: C_THEME.white,
            fontSize: 27,
            bold: true,
            fontFace: 'Calibri',
            align: 'left'
        });
        s.addText(subtitle, {
            x: 0.6,
            y: 0.68,
            w: 12.2,
            h: 0.28,
            color: C_THEME.gray,
            fontSize: 10,
            fontFace: 'Calibri',
            align: 'left'
        });
    };

    const addFooterBand = (target, leftLabel, centerLabel, rightLabel) => {
        const s = slideSafe(target);
        const now = new Date().toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        s.addShape(SHAPE.RECTANGLE, { x: 0, y: 7.02, w: 13.333, h: 0.44, fill: { color: C_THEME.dark } });
        s.addText(`Generated: ${now}`, {
            x: 0.35,
            y: 7.12,
            w: 3.8,
            h: 0.24,
            color: C_THEME.lightGray,
            fontSize: 8,
            fontFace: 'Calibri'
        });
        s.addText(leftLabel, {
            x: 4.3,
            y: 7.12,
            w: 4.7,
            h: 0.24,
            color: C_THEME.lightGray,
            fontSize: 8,
            align: 'center',
            fontFace: 'Calibri'
        });
        s.addText(rightLabel || 'HSBC Mexico - GPS DOME', {
            x: 9.2,
            y: 7.12,
            w: 3.8,
            h: 0.24,
            color: C_THEME.gray,
            fontSize: 8,
            align: 'right',
            fontFace: 'Calibri'
        });
        if (centerLabel) {
            s.addText(centerLabel, {
                x: 6,
                y: 7.12,
                w: 1.3,
                h: 0.24,
                color: C_THEME.lightGray,
                fontSize: 8,
                align: 'center',
                fontFace: 'Calibri'
            });
        }
    };

    const addKpiCard = (target, x, y, w, h, label, value, delta, note, tone) => {
        const s = slideSafe(target);
        s.addShape(SHAPE.ROUNDED_RECTANGLE, {
            x,
            y,
            w,
            h,
            fill: { color: C_THEME.white },
            line: { color: C_THEME.border, pt: 1 }
        });
        s.addShape(SHAPE.RECTANGLE, { x, y, w, h: 0.14, fill: { color: tone || C_THEME.red } });
        s.addText(label, {
            x: x + 0.24,
            y: y + 0.2,
            w: w - 0.48,
            h: 0.28,
            color: C_THEME.navy,
            fontSize: 9,
            bold: true,
            fontFace: 'Calibri'
        });
        s.addText(value, {
            x: x + 0.24,
            y: y + 0.62,
            w: w - 0.48,
            h: 0.72,
            color: C_THEME.dark,
            fontSize: 24,
            bold: true,
            fontFace: 'Calibri'
        });
        if (delta) {
            s.addText(delta, {
                x: x + 0.24,
                y: y + 1.45,
                w: w - 0.48,
                h: 0.28,
                color: C_THEME.muted,
                fontSize: 9,
                fontFace: 'Calibri'
            });
        }
        if (note) {
            s.addText(note, {
                x: x + 0.24,
                y: y + h - 0.46,
                w: w - 0.48,
                h: 0.28,
                color: C_THEME.muted,
                fontSize: 8,
                fontFace: 'Calibri'
            });
        }
    };

    const C_THEME = {
        navy: '0A1E42',
        red: 'DB0011',
        redLight: 'FEE2E2',
        dark: '0B1220',
        white: 'FFFFFF',
        black: '0A0A0A',
        gray: '94A3B8',
        lightGray: 'CBD5E1',
        muted: '64748B',
        border: 'E2E8F0',
        accent: '2563EB',
        success: '059669',
        warning: 'D97706'
    };

    const SHAPE = {
        RECTANGLE: 'rect',
        ROUNDED_RECTANGLE: 'roundRect',
        LINE: 'line'
    };

    const chartType = {
        LINE: 'line',
        BAR: 'bar',
        AREA: 'area'
    };

    showLoadingProgress({
        totalItems: 7,
        showDetails: true,
        initialPhrase: 'Generating Release Frequency presentation...'
    });

    try {
        updateProgress(1, 'Validating library...');
        await ensureReleaseFreqPptxLibrary();
        updateProgress(2, 'Building deck...');

        const pptx = new PptxGenJS();
        if (typeof window !== 'undefined' && window.PptxGenJS && window.PptxGenJS.shapes) {
            SHAPE.RECTANGLE = window.PptxGenJS.shapes.RECTANGLE || SHAPE.RECTANGLE;
            SHAPE.ROUNDED_RECTANGLE = window.PptxGenJS.shapes.ROUNDED_RECTANGLE || SHAPE.ROUNDED_RECTANGLE;
            SHAPE.LINE = window.PptxGenJS.shapes.LINE || SHAPE.LINE;
        }
        if (typeof window !== 'undefined' && window.PptxGenJS && window.PptxGenJS.charts) {
            chartType.LINE = window.PptxGenJS.charts.LINE || chartType.LINE;
            chartType.BAR = window.PptxGenJS.charts.BAR || chartType.BAR;
            chartType.AREA = window.PptxGenJS.charts.AREA || chartType.AREA;
        }
        pptx.layout = 'LAYOUT_16x9';
        pptx.title = 'Release Frequency Report';
        pptx.author = 'HSBC Mexico - GPS DOME';
        pptx.subject = 'Release Frequency Metrics';

        const scopeState = releaseFreqData.tree?.selected || {};
        const scopeType = scopeState.type || 'org';
        const selectedName = scopeState.name || '';
        const selectedId = scopeState.id || '';
        const selectedScopeLabel = scopeType === 'person'
            ? `Person ${selectedName || selectedId || 'N/A'}`
            : scopeType === 'pod'
                ? `Pod ${selectedName || selectedId || 'N/A'}`
                : 'Organization';

        const safeBu = (config.buCode || 'release_frequency').toString().replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
        const sortedRows = getSortedRows(rows);
        const scopeRows = sortedRows.length > 0 ? sortedRows : rows;
        const latestRow = [...scopeRows].reverse().find((row) => {
            return Number.isFinite(toSafeNumber(row.rf));
        }) || scopeRows[scopeRows.length - 1] || {};
        const latestYtdRow = [...scopeRows].reverse().find((row) => {
            return Number.isFinite(toSafeNumber(row.ytdRF));
        }) || latestRow || {};
        const firstRow = scopeRows[0] || {};
        const startLabel = firstRow.month || 'N/A';
        const latestLabel = latestRow.month || scopeRows[scopeRows.length - 1]?.month || 'N/A';
        const periodLabel = `${startLabel} to ${latestLabel}`;
        const okrTarget = Number(config.okrTarget) || 306.9;
        const recentRows = scopeRows.slice(-12);
        const allRows = [...scopeRows];
        const ytdValues = allRows.map((row) => toSafeNumber(row.ytdRF)).filter(Number.isFinite);
        const rfValues = allRows.map((row) => toSafeNumber(row.rf)).filter(Number.isFinite);
        const releaseValues = allRows.map((row) => toSafeNumber(row.releases)).filter(Number.isFinite);
        const headcountValues = allRows.map((row) => toSafeNumber(row.headcount)).filter(Number.isFinite);

        const latestRF = toSafeNumber(latestRow.rf);
        const latestYTD = toSafeNumber(latestYtdRow.ytdRF);
        const latestReleases = toSafeNumber(latestRow.releases);
        const latestHeadcount = toSafeNumber(latestRow.headcount);
        const previousRF = (() => {
            const idx = scopeRows.findIndex((row) => row === latestRow);
            for (let i = idx - 1; i >= 0; i--) {
                if (Number.isFinite(toSafeNumber(scopeRows[i].rf))) return toSafeNumber(scopeRows[i].rf);
            }
            return null;
        })();
        const deltaRF = Number.isFinite(previousRF) ? latestRF - previousRF : null;
        const ytdGap = Number.isFinite(latestYTD) && Number.isFinite(okrTarget) ? latestYTD - okrTarget : null;
        const avgRF = rfValues.length ? rfValues.reduce((acc, value) => acc + value, 0) / rfValues.length : null;
        const avgYTD = ytdValues.length ? ytdValues.reduce((acc, value) => acc + value, 0) / ytdValues.length : null;
        const avgReleases = releaseValues.length ? releaseValues.reduce((acc, value) => acc + value, 0) / releaseValues.length : null;
        const avgHeadcount = headcountValues.length ? headcountValues.reduce((acc, value) => acc + value, 0) / headcountValues.length : null;
        const missingHeadcount = allRows.filter((row) => !Number.isFinite(toSafeNumber(row.headcount))).length;
        const missingRf = allRows.filter((row) => !Number.isFinite(toSafeNumber(row.rf))).length;
        const missingYtd = allRows.filter((row) => !Number.isFinite(toSafeNumber(row.ytdRF))).length;
        const targetMet = Number.isFinite(latestYTD) ? latestYTD >= okrTarget : false;
        const bestRFRow = scopeRows.filter((row) => Number.isFinite(toSafeNumber(row.rf))).sort((a, b) => toSafeNumber(b.rf) - toSafeNumber(a.rf))[0];
        const worstRFRow = scopeRows.filter((row) => Number.isFinite(toSafeNumber(row.rf))).sort((a, b) => toSafeNumber(a.rf) - toSafeNumber(b.rf))[0];

        const monthLabels = recentRows.map(row => String(row.month || '--'));
        const chartYtd = recentRows.map(row => {
            const value = toSafeNumber(row.ytdRF);
            return Number.isFinite(value) ? value : null;
        });
        const chartRF = recentRows.map(row => {
            const value = toSafeNumber(row.rf);
            return Number.isFinite(value) ? value : null;
        });
        const chartReleases = recentRows.map(row => {
            const value = toSafeNumber(row.releases);
            return Number.isFinite(value) ? value : null;
        });
        const chartTarget = new Array(recentRows.length).fill(Number.isFinite(okrTarget) ? okrTarget : 306.9);
        const trendAxisValues = [...chartYtd.filter(Number.isFinite), ...chartRF.filter(Number.isFinite)];
        const trendAxisMin = trendAxisValues.length ? Math.min(...trendAxisValues) : 0;

        updateProgress(3, 'Creating cover and executive snapshot...');

        const cover = pptx.addSlide();
        const coverSafe = slideSafe(cover);
        coverSafe.addShape(SHAPE.RECTANGLE, { x: 0, y: 0, w: 13.333, h: 7.5, fill: { color: C_THEME.navy } });
        coverSafe.addShape(SHAPE.RECTANGLE, { x: 0, y: 0, w: 0.12, h: 7.5, fill: { color: C_THEME.red } });
        coverSafe.addShape(SHAPE.RECTANGLE, { x: 0.2, y: 0.9, w: 12.9, h: 0.14, fill: { color: C_THEME.red } });
        coverSafe.addText('Release Frequency Executive Report', {
            x: 0.55, y: 0.55, w: 12.0, h: 0.75,
            color: C_THEME.white, bold: true, fontSize: 36, fontFace: 'Calibri', align: 'left'
        });
        coverSafe.addText('Premium analysis of release cadence and deployment throughput', {
            x: 0.55, y: 1.45, w: 12.0, h: 0.35,
            color: C_THEME.lightGray, fontSize: 13, fontFace: 'Calibri', align: 'left'
        });
        coverSafe.addText(`Scope: ${selectedScopeLabel}`, {
            x: 0.55, y: 2.15, w: 12.0, h: 0.35,
            color: C_THEME.white, fontSize: 18, fontFace: 'Calibri', bold: true, align: 'left'
        });
        coverSafe.addText(`BU: ${config.buName || config.buCode || 'N/A'} (${config.buCode || 'N/A'})`, {
            x: 0.55, y: 2.7, w: 12.0, h: 0.3,
            color: C_THEME.gray, fontSize: 12, fontFace: 'Calibri'
        });
        coverSafe.addText(`Level ${config.orgLevel || 'N/A'} - ${config.orgName || 'N/A'}`, {
            x: 0.55, y: 3.05, w: 12.0, h: 0.3,
            color: C_THEME.gray, fontSize: 12, fontFace: 'Calibri'
        });
        coverSafe.addText(`Period: ${periodLabel}`, {
            x: 0.55, y: 3.4, w: 12.0, h: 0.3,
            color: C_THEME.gray, fontSize: 12, fontFace: 'Calibri'
        });
        coverSafe.addText('Data Source: HEET Release Frequency / Pods metrics (with cache fallback)', {
            x: 0.55, y: 4.1, w: 12.0, h: 0.3,
            color: C_THEME.lightGray, fontSize: 11, fontFace: 'Calibri'
        });

        addFooterBand(cover, `Rows: ${allRows.length}`, `OKR ${okrTarget}`, 'HSBC Mexico - GPS DOME');

        const summary = pptx.addSlide();
        addHeaderBand(summary, 'Release Frequency Summary', `Scope snapshot and key indicators (latest ${latestLabel})`, C_THEME.red);
        const summarySafe = slideSafe(summary);
        summarySafe.addShape(SHAPE.RECTANGLE, { x: 0.55, y: 1.2, w: 12.1, h: 0.02, fill: { color: C_THEME.border } });

        addKpiCard(summary, 0.45, 1.45, 3.05, 1.85,
            'Latest RF', releaseFreqFormatNumber(latestRF, 1), deltaRF !== null ? `MoM: ${signed(deltaRF, 1)}` : 'No data', 'Monthly release frequency', C_THEME.red);
        addKpiCard(summary, 3.67, 1.45, 3.05, 1.85,
            'Latest YTD RF', releaseFreqFormatNumber(latestYTD, 1), ytdGap !== null ? `vs target: ${safePercent(ytdGap / (okrTarget || 1) * 100, 1)}` : null, `Target: ${releaseFreqFormatNumber(okrTarget, 1)}`, targetMet ? C_THEME.success : C_THEME.warning);
        addKpiCard(summary, 6.9, 1.45, 3.05, 1.85,
            'Avg RF (Window)', releaseFreqFormatNumber(avgRF, 1), avgRF && latestRF && Number.isFinite(latestRF) ? `Latest: ${releaseFreqFormatNumber(latestRF, 1)}` : null, 'Mean over selected period', C_THEME.accent);
        addKpiCard(summary, 10.13, 1.45, 2.75, 1.85,
            'Avg Releases', Number.isFinite(avgReleases) ? avgReleases.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '--',
            Number.isFinite(avgHeadcount) ? `Headcount avg: ${avgHeadcount.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : null,
            'Production release activity',
            C_THEME.red);

        const bestLabel = bestRFRow ? `${bestRFRow.month}: ${releaseFreqFormatNumber(bestRFRow.rf, 1)}` : '--';
        const worstLabel = worstRFRow ? `${worstRFRow.month}: ${releaseFreqFormatNumber(worstRFRow.rf, 1)}` : '--';
        summarySafe.addText(`Best month (RF): ${bestLabel}`, {
            x: 0.55, y: 3.55, w: 6.2, h: 0.3, color: C_THEME.navy, bold: true, fontSize: 13, fontFace: 'Calibri'
        });
        summarySafe.addText(`Lowest month (RF): ${worstLabel}`, {
            x: 0.55, y: 3.9, w: 6.2, h: 0.3, color: C_THEME.navy, bold: true, fontSize: 13, fontFace: 'Calibri'
        });
        summarySafe.addText(`Missing values -> RF: ${missingRf}, YTD: ${missingYtd}, Headcount: ${missingHeadcount}`, {
            x: 0.55, y: 4.35, w: 6.2, h: 0.3, color: C_THEME.muted, fontSize: 10, fontFace: 'Calibri'
        });

        summarySafe.addText('Executive Interpretation', {
            x: 6.8, y: 3.55, w: 6.0, h: 0.3, color: C_THEME.navy, bold: true, fontSize: 13, fontFace: 'Calibri'
        });
        summarySafe.addShape(SHAPE.ROUNDED_RECTANGLE, { x: 6.75, y: 3.88, w: 6.08, h: 1.85, fill: { color: C_THEME.white }, line: { color: C_THEME.border, pt: 1 } });
        summarySafe.addText(
            `Selected scope is ${selectedScopeLabel.toLowerCase()}. `
            + `Current YTD RF ${Number.isFinite(latestYTD) ? releaseFreqFormatNumber(latestYTD, 1) : 'N/A'} `
            + `vs target ${releaseFreqFormatNumber(okrTarget, 1)} ${(Number.isFinite(latestYTD) && targetMet) ? 'is above' : 'is below'}. `
            + `Releases trend and RF trend are shown in the next slide.`,
            {
                x: 6.95,
                y: 4.08,
                w: 5.7,
                h: 1.45,
                color: C_THEME.muted,
                fontSize: 11,
                valign: 'top',
                breakLine: true,
                fontFace: 'Calibri'
            }
        );

        addFooterBand(summary, `Scope: ${selectedScopeLabel}`, '2/7', 'HSBC Mexico - GPS DOME');

        updateProgress(4, 'Adding RF trend analysis...');
        const trend = pptx.addSlide();
        addHeaderBand(trend, 'RF Trend', `Evolution over the latest ${recentRows.length} month window`, C_THEME.red);
        const trendSafe = slideSafe(trend);
        trendSafe.addText('RF and YTD Trend', {
            x: 0.55, y: 1.32, w: 6.5, h: 0.28, color: C_THEME.navy, bold: true, fontSize: 14, fontFace: 'Calibri'
        });
        trendSafe.addChart(chartType.LINE, [
            { name: 'YTD RF', labels: monthLabels, values: chartYtd },
            { name: 'Monthly RF', labels: monthLabels, values: chartRF },
            { name: 'OKR Target', labels: monthLabels, values: chartTarget }
        ], {
            x: 0.55, y: 1.7, w: 7.8, h: 4.6,
            chartArea: { h: '70%' },
            showValue: true,
            showLegend: true,
            legendPos: 'b',
            barDir: 'col',
            lineSize: 2,
            chartColors: [C_THEME.accent, C_THEME.red, C_THEME.success],
            valAxisMinVal: Math.max(0, Math.floor(trendAxisMin) - 20)
        });

        const monthlyRowsForTrend = [...recentRows].reverse().slice(0, 6).map(row => [
            row.month || '--',
            releaseFreqFormatNumber(row.rf, 1),
            Number.isFinite(toSafeNumber(row.ytdRF)) ? releaseFreqFormatNumber(row.ytdRF, 1) : '--',
            Number.isFinite(toSafeNumber(row.change)) ? signed(toSafeNumber(row.change), 1) : '--'
        ]);
        trendSafe.addText('Latest trend highlights', {
            x: 8.6, y: 1.28, w: 4.3, h: 0.35, color: C_THEME.navy, bold: true, fontSize: 13, fontFace: 'Calibri'
        });
        trendSafe.addTable([
            ['Month', 'RF', 'YTD RF', 'Monthly Δ'],
            ...monthlyRowsForTrend
        ], {
            x: 8.6,
            y: 1.72,
            w: 4.38,
            h: 2.68,
            fontSize: 9,
            color: C_THEME.black,
            border: { color: C_THEME.border, pt: 1 },
            fill: C_THEME.white,
            colW: [1.6, 0.7, 1.0, 1.08]
        });
        trendSafe.addText('Interpretation', {
            x: 8.6, y: 4.6, w: 4.3, h: 0.3, color: C_THEME.navy, bold: true, fontSize: 12, fontFace: 'Calibri'
        });
        trendSafe.addText(
            `Current RF change vs previous available month: ${deltaRF !== null ? signed(deltaRF, 1) : 'N/A'}. `
            + `YTD gap vs OKR: ${ytdGap !== null ? safePercent((ytdGap / (okrTarget || 1)) * 100, 1) : 'N/A'}.`
            + ` Missing RF points: ${missingRf}.`,
            { x: 8.6, y: 4.9, w: 4.38, h: 1.2, color: C_THEME.muted, fontSize: 9, valign: 'top', breakLine: true, fontFace: 'Calibri' }
        );
        addFooterBand(trend, `Rows plotted: ${recentRows.length}`, '3/7', 'HSBC Mexico - GPS DOME');

        updateProgress(5, 'Adding release and capacity view...');
        const operations = pptx.addSlide();
        addHeaderBand(operations, 'Releases & Capacity', `Releases, Headcount and Release Frequency correlation`, C_THEME.accent);
        const operationsSafe = slideSafe(operations);
        operationsSafe.addText('Capacity & Throughput', {
            x: 0.55, y: 1.32, w: 7.0, h: 0.3, color: C_THEME.navy, bold: true, fontSize: 14, fontFace: 'Calibri'
        });
        operationsSafe.addChart(chartType.BAR, [
            { name: 'Monthly releases', labels: monthLabels, values: chartReleases },
            { name: 'Monthly RF', labels: monthLabels, values: chartRF }
        ], {
            x: 0.55, y: 1.68, w: 7.0, h: 4.5,
            barDir: 'col',
            barGrouping: 'clustered',
            showValue: true,
            valAxisMinVal: 0,
            chartColors: [C_THEME.accent, C_THEME.red],
            dataLabelFontSize: 8,
            dataLabelColor: C_THEME.black
        });

        const lastRows = recentRows.map(row => [
            row.month || '--',
            Number.isFinite(toSafeNumber(row.releases)) ? toSafeNumber(row.releases).toLocaleString() : '--',
            Number.isFinite(toSafeNumber(row.headcount)) ? toSafeNumber(row.headcount).toLocaleString() : '--',
            Number.isFinite(toSafeNumber(row.rf)) ? releaseFreqFormatNumber(row.rf, 1) : '--',
            Number.isFinite(toSafeNumber(row.calDays)) ? String(row.calDays) : '--'
        ]);
        operationsSafe.addText('Detail snapshot', {
            x: 8, y: 1.32, w: 4.95, h: 0.3, color: C_THEME.navy, bold: true, fontSize: 13, fontFace: 'Calibri'
        });
        operationsSafe.addTable([
            ['Month', 'Releases', 'Headcount', 'RF', 'Cal. Days'],
            ...lastRows
        ], {
            x: 8,
            y: 1.72,
            w: 5.1,
            h: 4.5,
            fontSize: 8,
            color: C_THEME.black,
            border: { color: C_THEME.border, pt: 1 },
            fill: C_THEME.white,
            colW: [1.2, 1.05, 1.0, 0.95, 0.8]
        });
        addFooterBand(operations, `Data completeness: missing headcount ${missingHeadcount}`, '4/7', 'HSBC Mexico - GPS DOME');

        updateProgress(6, 'Building detailed monthly table...');
        const detail = pptx.addSlide();
        addHeaderBand(detail, 'Monthly Detail', 'Full monthly table with RF, releases, headcount, YTD and deltas', C_THEME.red);
        const detailSafe = slideSafe(detail);
        const detailTableRows = [...scopeRows].slice(-18).reverse().map(row => [
            row.month || '--',
            row.year !== undefined ? String(row.year) : '--',
            Number.isFinite(toSafeNumber(row.rf)) ? releaseFreqFormatNumber(row.rf, 1) : '--',
            Number.isFinite(toSafeNumber(row.change)) ? signed(toSafeNumber(row.change), 1) : '--',
            Number.isFinite(toSafeNumber(row.releases)) ? toSafeNumber(row.releases).toLocaleString() : '--',
            Number.isFinite(toSafeNumber(row.headcount)) ? toSafeNumber(row.headcount).toLocaleString() : '--',
            Number.isFinite(toSafeNumber(row.ytdRF)) ? releaseFreqFormatNumber(row.ytdRF, 1) : '--',
            Number.isFinite(toSafeNumber(row.calDays)) ? String(row.calDays) : '--'
        ]);
        detailSafe.addText('Month-by-month detail (latest period first)', {
            x: 0.55, y: 1.1, w: 12.2, h: 0.3, color: C_THEME.navy, bold: true, fontSize: 13, fontFace: 'Calibri'
        });
        detailSafe.addTable([
            ['Month', 'Year', 'RF', 'Δ RF', 'Releases', 'Headcount', 'YTD RF', 'Cal. days'],
            ...detailTableRows
        ], {
            x: 0.55,
            y: 1.5,
            w: 12.23,
            h: 5.2,
            fontSize: 8,
            color: C_THEME.black,
            border: { color: C_THEME.border, pt: 1 },
            fill: C_THEME.white,
            valign: 'middle'
        });
        addFooterBand(detail, `Rows included: ${detailTableRows.length}`, '5/7', 'HSBC Mexico - GPS DOME');

        updateProgress(7, 'Finalizing file...');
        const startLabelSanitized = startLabel
            .toString()
            .toLowerCase()
            .replace(/[^a-zA-Z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');
        const endLabelSanitized = latestLabel
            .toString()
            .toLowerCase()
            .replace(/[^a-zA-Z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '');
        const periodTag = `${startLabelSanitized || 'period-start'}_${endLabelSanitized || 'period-end'}`;
        const fileName = `release_frequency_${safeBu}_${periodTag}_${new Date().toISOString().split('T')[0]}.pptx`;
        await pptx.writeFile({ fileName });
        showToast('Release Frequency presentation generated successfully', 'success');
    } catch (error) {
        console.error('[ReleaseFreq] Failed to generate Release Frequency PPTX:', error);
        showToast('Could not generate Release Frequency presentation', 'error');
    } finally {
        hideLoadingProgress();
    }
}
