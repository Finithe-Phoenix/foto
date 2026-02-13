import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanupMocks } from '../setup.js';

import { releaseFreqData } from '../../js/data-store.js';
import * as toastModule from '../../js/ui/toast.js';
import * as progressModule from '../../js/ui/progress.js';
import {
    __resetReleaseFreqInternalCaches,
    fetchReleaseFreqPodById,
    fetchReleaseFreqPodChangesById,
    fetchReleaseFreqPodMembersById,
    fetchReleaseFreqV1ChangesByMonth,
    fetchReleaseFreqChangeById,
    loadReleaseFreqDataFromPayload,
    loadReleaseFreqV1Payload,
    loadReleaseFreqV1ChangesPayload,
    loadReleaseFreqPodMembersPayload,
    loadReleaseFreqData,
    generateReleaseFreqPPTX
} from '../../js/api/release-frequency.js';

function makeFetchResponse(payload, status = 200) {
    return {
        ok: status >= 200 && status < 300,
        status,
        statusText: status === 200 ? 'OK' : 'ERR',
        json: async () => payload,
        text: async () => JSON.stringify(payload)
    };
}

function mockFetchByEndpoint(routeMap = {}, options = {}) {
    const routeEntries = Object.entries(routeMap).map(([route, payload]) => {
        let queue;
        if (Array.isArray(payload)) {
            queue = (payload.length > 0 && Array.isArray(payload[0]))
                ? [...payload]
                : [payload];
        } else {
            queue = [payload];
        }

        return {
            route,
            queue,
            defaultPayload: options.preserveLastPayload ? (queue.length ? queue[queue.length - 1] : null) : undefined
        };
    }).sort((a, b) => b.route.length - a.route.length);

    const normalizePath = (value) => {
        if (typeof value !== 'string') return '/';
        const trimmed = value.split('?')[0].split('#')[0].trim();
        const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
        return withLeadingSlash.length > 1
            ? withLeadingSlash.replace(/\/+$/, '')
            : '/';
    };

    const buildPathCandidates = (path) => {
        const normalized = normalizePath(path);
        const withoutApiPrefix = normalized.startsWith('/api/') ? normalized.slice(4) : normalized;
        const candidates = new Set([normalized, withoutApiPrefix]);
        if (normalized === '/api') {
            candidates.add('/');
        }
        return Array.from(candidates);
    };

    const normalizePattern = (route) => {
        try {
            if (route.startsWith('http://') || route.startsWith('https://')) {
                const parsed = new URL(route);
                return {
                    path: normalizePath(parsed.pathname),
                    query: parsed.searchParams
                };
            }

            const [rawPath, rawQuery = ''] = route.split('?');
            const path = normalizePath(rawPath);
            const query = new URLSearchParams(rawQuery);
            return { path, query };
        } catch (_err) {
            return { path: normalizePath(route), query: new URLSearchParams() };
        }
    };

    global.fetch = vi.fn((url) => {
        const textUrl = String(url);
        let parsedUrl;
        let requestPath = null;
        let requestQuery = null;

        try {
            parsedUrl = new URL(textUrl);
            requestPath = parsedUrl.pathname;
            requestQuery = parsedUrl.searchParams;
        } catch (_err) {
            requestPath = textUrl;
            requestQuery = null;
        }

        for (const entry of routeEntries) {
            const { path: patternPath, query: patternQuery } = normalizePattern(entry.route);
            const requestPathCandidates = requestPath === null ? [] : buildPathCandidates(requestPath);
            const hasPathMatch = requestPathCandidates.some((candidate) => candidate === patternPath
                || candidate === `/api${patternPath}`
            );

            const hasQueryMatch = patternQuery.toString() === ''
                ? true
                : (() => {
                if (!requestQuery) return false;
                for (const [key, value] of patternQuery.entries()) {
                    if (requestQuery.getAll(key).join('|') !== [value].join('|')) {
                        return false;
                    }
                }
                return true;
            })();

            if (!hasPathMatch || !hasQueryMatch) {
                continue;
            }

            if (entry.queue.length > 0) {
                return Promise.resolve(makeFetchResponse(entry.queue.shift()));
            }

            if (entry.defaultPayload !== undefined) {
                return Promise.resolve(makeFetchResponse(entry.defaultPayload));
            }
        }

        const routes = routeEntries
            .map((entry) => entry.route)
            .join(', ');
        return Promise.reject(new Error(`No mock configured for endpoint: ${textUrl} | routes=[${routes}]`));
    });
}

function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function countFetchCalls(pathFragment) {
    return global.fetch.mock.calls
        .map(([url]) => String(url))
        .filter((url) => url.includes(pathFragment)).length;
}

function ensureCheckboxYearSelection(years) {
    const normalizedYears = new Set(years.map((year) => String(year).trim()));
    const allCheckboxes = Array.from(document.querySelectorAll('.rf-year-chips input[type="checkbox"]'));

    allCheckboxes.forEach((checkbox) => {
        checkbox.checked = normalizedYears.has(String(checkbox.value).trim());
    });

    normalizedYears.forEach((year) => {
        if (!allCheckboxes.some((checkbox) => String(checkbox.value).trim() === year)) {
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.value = year;
            checkbox.checked = true;
            const yearContainer = document.querySelector('.rf-year-chips');
            if (yearContainer) {
                yearContainer.appendChild(checkbox);
            }
        }
    });
}

async function ensurePodNodeVisible(podId, options = {}) {
    const maxAttempts = Number.isFinite(options.maxAttempts) ? options.maxAttempts : 40;
    const delayMs = Number.isFinite(options.delayMs) ? options.delayMs : 240;
    const selector = `button[data-node-type="pod"][data-node-id="${podId}"]`;
    const shouldExpandAncestors = options.expandAncestors !== false;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const podButton = document.querySelector(selector);
        if (podButton) return podButton;

        if (shouldExpandAncestors) {
            const treeContainer = document.getElementById('rfTreeContainer');
            if (!treeContainer) return null;
            const rootToggle = treeContainer.querySelector('[data-node-id="root"][data-node-type="org"][data-rf-tree-action="toggle"], [data-node-id="root"][data-rf-tree-action="toggle"]');

            if (rootToggle && !rootToggle.classList.contains('expanded') && /Expand/.test(rootToggle.getAttribute('aria-label') || '')) {
                rootToggle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
                await wait(delayMs);
                continue;
            }

            const collapsedOrgToggle = treeContainer.querySelector('[data-rf-tree-action="toggle"][data-node-type="org"]:not(.expanded), [data-rf-tree-action="toggle"]:not(.expanded):not([data-node-id="root"])');
            if (collapsedOrgToggle) {
                collapsedOrgToggle.dispatchEvent(new MouseEvent('click', { bubbles: true }));
                await wait(delayMs);
                continue;
            }
        }

        const container = document.getElementById('rfTreeContainer');
        const status = document.getElementById('rfTreeStatus');
        const hasRoot = container?.querySelector?.('ul.rf-tree-root') != null;
        const hasTreeError = status && /Failed to load hierarchy/.test(String(status.textContent || ''));
        const allPodButtons = document.querySelectorAll('button[data-node-type="pod"]');

        if (allPodButtons.length === 1 && hasRoot && !hasTreeError) {
            return allPodButtons[0];
        }

        if (hasTreeError && !releaseFreqData.podsV1) {
            return null;
        }

        if (hasRoot && allPodButtons.length === 0 && releaseFreqData.tree?.nodes && hasTreeError) {
            return null;
        }

        await wait(delayMs);
    }

    return null;
}

function resetReleaseFreqData() {
    releaseFreqData.months = [];
    releaseFreqData.config = {};
    releaseFreqData.rawChanges = [];
    releaseFreqData.releaseFrequencyV1 = null;
    releaseFreqData.releaseFrequencyV1Changes = null;
    releaseFreqData.podsV1Metrics = null;
    releaseFreqData.podsV1 = null;
    releaseFreqData.podV1ById = {};
    releaseFreqData.podChangesById = {};
    releaseFreqData.podMembersById = {};
    releaseFreqData.personRowsByPsid = {};
    releaseFreqData.metrics = null;
    releaseFreqData.metricsSsc = null;
    releaseFreqData.changeDetails = {};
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
}

function buildMinimalReleaseFreqDOM(year = '2025') {
    document.body.innerHTML = `
        <input id="rfBUCode" value="RTN07438" />
        <input id="rfBUName" value="GPSTech RTP" />
        <input id="rfOrgName" value="CIB Technology" />
        <input id="rfOKRTarget" value="306.9" />
        <select id="rfOrgLevel"><option value="2" selected>2</option></select>
        <div class="rf-year-chips"><input type="checkbox" value="${year}" checked /></div>
        <div id="rfTreeContainer"></div>
        <div id="rfTreeStatus"></div>
    `;
}

function buildNoTreeReleaseFreqDOM(year = '2025') {
    document.body.innerHTML = `
        <input id="rfBUCode" value="RTN07438" />
        <input id="rfBUName" value="GPSTech RTP" />
        <input id="rfOrgName" value="CIB Technology" />
        <input id="rfOKRTarget" value="306.9" />
        <select id="rfOrgLevel"><option value="2" selected>2</option></select>
        <div class="rf-year-chips"><input type="checkbox" value="${year}" checked /></div>
    `;
}

function buildReleaseFreqTreeTestDOM() {
    buildMinimalReleaseFreqDOM();
    document.body.insertAdjacentHTML('beforeend', `
        <div id="rfHeroSubtitle"></div>
        <div id="rfTeamBadge"></div>
        <div id="rfContextBadge"></div>
        <div id="rfHero"></div>
        <div id="rfChartSection"></div>
        <div id="rfSecondaryCharts"></div>
        <div id="rfTableSection"></div>
        <div id="rfDefinitions"></div>
        <div id="rfTreeSection"></div>
    `);
}

function buildPayloadReleaseFreqDOM() {
    document.body.innerHTML = `
        <div id="rfHeroSubtitle"></div>
        <div id="rfTeamBadge"></div>
        <div id="rfContextBadge"></div>
        <div id="rfHero"></div>
        <div id="rfChartSection"></div>
        <div id="rfSecondaryCharts"></div>
        <div id="rfTableSection"></div>
        <div id="rfDefinitions"></div>
        <div id="rfTreeContainer"></div>
        <div id="rfTreeStatus"></div>
        <div id="rfTreeSection"></div>
    `;
}

describe('Release Frequency optimization and integration tests', () => {
    beforeEach(() => {
        cleanupMocks();
        resetReleaseFreqData();
        __resetReleaseFreqInternalCaches();
        vi.spyOn(toastModule, 'showToast').mockImplementation(() => { });
        vi.spyOn(progressModule, 'showLoading').mockImplementation(() => { });
        vi.spyOn(progressModule, 'hideLoading').mockImplementation(() => { });
        vi.spyOn(progressModule, 'showLoadingProgress').mockImplementation(() => { });
        vi.spyOn(progressModule, 'hideLoadingProgress').mockImplementation(() => { });
        vi.spyOn(progressModule, 'updateProgress').mockImplementation(() => { });
        document.body.innerHTML = '';
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('reusa endpoints de pods/v1-changes con deduplicación en vuelo', async () => {
        const changesPayload = [
            { changeId: 'CHG1', plannedStartDate: '2025-01-10T00:00:00Z', productionSystem: true },
            { changeId: 'CHG2', plannedStartDate: '2025-01-11T00:00:00Z', productionSystem: true }
        ];
        global.fetch.mockResolvedValueOnce(makeFetchResponse(changesPayload));

        const [first, second] = await Promise.all([
            fetchReleaseFreqPodChangesById('pod-x', { years: ['2025'], includeMembersHeadcount: false }),
            fetchReleaseFreqPodChangesById('pod-x', { years: ['2025'], includeMembersHeadcount: false })
        ]);

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(first.rows).toHaveLength(1);
        expect(second.rows).toHaveLength(1);
        expect(String(global.fetch.mock.calls[0][0])).toContain('/pods/v1/pod-x/changes');
    });

    it('no hace llamada extra de members cuando includeMembersHeadcount=false', async () => {
        const changesPayload = [
            { changeId: 'C1', plannedStartDate: '2026-01-10T00:00:00Z', productionSystem: true }
        ];

        global.fetch.mockResolvedValueOnce(makeFetchResponse(changesPayload));
        const result = await fetchReleaseFreqPodChangesById('pod-x', { years: ['2026'], includeMembersHeadcount: false });

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(result.members).toBeNull();
        expect(result.rows).toHaveLength(1);
    });

    it('invalida el cache de /pods/v1/{podId} al cambiar lastMonthsToIncludeInMetrics', async () => {
        const podPayload = {
            podId: 'pod-x',
            metrics: {
                pdtppy: {
                    values: {
                        '2026-01': { parameters: { headcount: 5, releasesNumber: 1, days: 31 } }
                    }
                }
            }
        };

        global.fetch.mockResolvedValueOnce(makeFetchResponse(podPayload)).mockResolvedValueOnce(makeFetchResponse(podPayload));

        await fetchReleaseFreqPodById('pod-x', { years: ['2026'], lastMonthsToIncludeInMetrics: 3 });
        await fetchReleaseFreqPodById('pod-x', { years: ['2026'], lastMonthsToIncludeInMetrics: 6 });

        expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('deduplica /pods/v1/{podId} con años en distinto orden', async () => {
        const podPayload = {
            podId: 'pod-x',
            metrics: {
                pdtppy: {
                    values: {
                        '2026-01': { parameters: { headcount: 5, releasesNumber: 1, days: 31 } }
                    }
                }
            }
        };

        global.fetch.mockResolvedValue(makeFetchResponse(podPayload));

        const [first, second] = await Promise.all([
            fetchReleaseFreqPodById('pod-x', { years: ['2026', '2025'] }),
            fetchReleaseFreqPodById('pod-x', { years: ['2025', '2026'] })
        ]);

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(first.podId).toBe('pod-x');
        expect(second.podId).toBe('pod-x');
        expect(first.payload).toEqual(second.payload);
    });

    it('cachea detalle de cambios por changeId y reutiliza la respuesta', async () => {
        global.fetch.mockResolvedValue(makeFetchResponse({ changeId: 'CHG1', productionSystem: true }));

        const first = await fetchReleaseFreqChangeById('CHG1');
        const second = await fetchReleaseFreqChangeById('CHG1');

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(second).toEqual(first);
    });

    it('invalida cache mensual de /release-frequency/v1/changes al cambiar años', async () => {
        releaseFreqData.config = {
            buCode: 'RTN07438',
            buName: 'GPSTech RTP',
            orgLevel: '2',
            orgName: 'CIB Technology',
            years: ['2025']
        };

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse([{ changeId: 'X1' }]))
            .mockResolvedValueOnce(makeFetchResponse([{ changeId: 'X2' }]));

        const first = await fetchReleaseFreqV1ChangesByMonth('2025-01');
        releaseFreqData.config.years = ['2026'];
        const second = await fetchReleaseFreqV1ChangesByMonth('2025-01');

        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(first.changes).toEqual([{ changeId: 'X1' }]);
        expect(second.changes).toEqual([{ changeId: 'X2' }]);
    });

    it('genera árbol de pods y reutiliza cache de /pods/v1 sin red con la misma config', async () => {
        buildMinimalReleaseFreqDOM('2026');
        global.localStorage.getItem.mockImplementation(() => null);

        const emptyMetricPayload = [];
        const podsPayload = [
            {
                podId: 'pod-777',
                podName: 'Payments Pod',
                organisation: {
                    level2: 'CIB Technology',
                    level3: 'GPSTech RTP',
                    level4: 'GPS Tech',
                    level5: 'Digital'
                },
                metrics: {
                    pdtppy: {
                        values: {
                            '2026-01': {
                                parameters: {
                                    headcount: 8,
                                    releasesNumber: 12,
                                    days: 31
                                }
                            }
                        }
                    }
                }
            }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(emptyMetricPayload))
            .mockResolvedValueOnce(makeFetchResponse(emptyMetricPayload))
            .mockResolvedValueOnce(makeFetchResponse(podsPayload));

        await loadReleaseFreqData();
        await wait(20);

        expect(releaseFreqData.podsV1).toEqual(podsPayload);
        expect(releaseFreqData.tree?.nodes).toBeTruthy();

        const collectPodLabels = (node) => {
            const nodes = [];
            if (!node || typeof node !== 'object') return nodes;
            if (node.type === 'pod' && node.label) nodes.push(node.label);
            if (Array.isArray(node.children)) {
                node.children.forEach((child) => {
                    nodes.push(...collectPodLabels(child));
                });
            }
            if (Array.isArray(node.pods)) {
                node.pods.forEach((pod) => {
                    nodes.push(...collectPodLabels(pod));
                });
            }
            return nodes;
        };
        const treePodLabels = collectPodLabels(releaseFreqData.tree.nodes);
        expect(treePodLabels).toContain('Payments Pod');

        const container = document.getElementById('rfTreeContainer');
        expect(container?.innerHTML).toContain('CIB Technology');

        global.fetch.mockClear();
        await loadReleaseFreqData();
        await wait(20);
        expect(global.fetch).toHaveBeenCalledTimes(0);
    });

    it('respeta TTL de 90s al reutilizar cache de carga general', async () => {
        buildMinimalReleaseFreqDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const now = Date.now();
        const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(now);

        global.fetch.mockResolvedValueOnce(makeFetchResponse([{
            date: '2025-08',
            pdtppy: { value: 72, headcount: 100, calendarDays: 31, releasesCount: 100 },
            ytdPdtppy: { value: 72, headcount: 100, calendarDays: 31, releasesCount: 100 }
        }]));

        await loadReleaseFreqData();
        nowSpy.mockReturnValue(now + 90_000 + 1);

        global.fetch.mockResolvedValueOnce(makeFetchResponse([{
            date: '2025-08',
            pdtppy: { value: 73, headcount: 100, calendarDays: 31, releasesCount: 101 },
            ytdPdtppy: { value: 73, headcount: 100, calendarDays: 31, releasesCount: 101 }
        }]));

        await loadReleaseFreqData();

        expect(global.fetch).toHaveBeenCalledTimes(2);
        nowSpy.mockRestore();
    });

    it('genera PPTX con el contexto seleccionado (persona)', async () => {
        const slide = {
            addText: vi.fn(),
            addTable: vi.fn(),
            background: null
        };
        const writeFile = vi.fn().mockResolvedValue(undefined);

        global.PptxGenJS = vi.fn().mockImplementation(() => ({
            addSlide: vi.fn().mockReturnValue(slide),
            writeFile,
            layout: ''
        }));

        releaseFreqData.months = [
            { month: 'Jan 2026', rf: 300.1, releases: 120, headcount: 10, calDays: 31, ytdRF: 275.4 }
        ];
        releaseFreqData.config = {
            buCode: 'RTN21231',
            buName: 'GPSTech RTP',
            orgName: 'CIB Technology',
            orgLevel: '2',
            okrTarget: 306.9,
            years: ['2026']
        };
        releaseFreqData.tree = {
            selected: {
                type: 'person',
                id: 'CP001001',
                name: 'Ada Lovelace',
                scopeKey: 'scope'
            }
        };

        await generateReleaseFreqPPTX();

        expect(writeFile).toHaveBeenCalledTimes(1);
        expect(toastModule.showToast).toHaveBeenCalledWith(
            'Release Frequency presentation generated successfully',
            'success'
        );
    });

    it('rechaza carga si no hay ningun ano seleccionado y evita llamadas', async () => {
        document.body.innerHTML = `
            <input id="rfBUCode" value="RTN07438" />
            <input id="rfBUName" value="GPSTech RTP" />
            <input id="rfOrgName" value="CIB Technology" />
            <input id="rfOKRTarget" value="306.9" />
            <select id="rfOrgLevel"><option value="2" selected>2</option></select>
            <div class="rf-year-chips">
                <input type="checkbox" value="2025" />
            </div>
        `;
        global.localStorage.getItem.mockImplementation(() => null);

        await loadReleaseFreqData();

        expect(global.fetch).toHaveBeenCalledTimes(0);
        expect(toastModule.showToast).toHaveBeenCalledWith('Please select at least one year', 'error');
    });

    it('carga payload v1 y actualiza releaseFreqData de manera valida', () => {
        buildPayloadReleaseFreqDOM();

        const ok = loadReleaseFreqV1Payload([
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ], { years: ['2025'] });

        expect(ok).toBe(true);
        expect(releaseFreqData.releaseFrequencyV1).toEqual([
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ]);
        expect(releaseFreqData.months).toHaveLength(1);
        expect(releaseFreqData.months[0]).toMatchObject({ month: 'Aug 2025', rf: 72 });
    });

    it('rechaza loadReleaseFreqV1Payload cuando el payload no tiene filas validas', () => {
        buildPayloadReleaseFreqDOM();

        const ok = loadReleaseFreqV1Payload([], { years: ['2025'] });

        expect(ok).toBe(false);
        expect(toastModule.showToast).toHaveBeenCalledWith(
            'Invalid Release Frequency v1 payload',
            'error'
        );
    });

    it('acepta payload de cambios crudos cuando se provee fecha', () => {
        buildPayloadReleaseFreqDOM();

        const ok = loadReleaseFreqV1ChangesPayload(
            [{ changeId: 'CHG1', productionSystem: true, plannedStartDate: '2025-08-01T10:00:00Z' }],
            { date: '2025-08' }
        );

        expect(ok).toBe(true);
        expect(releaseFreqData.releaseFrequencyV1Changes).toEqual([
            {
                date: '2025-08',
                changes: [{ changeId: 'CHG1', productionSystem: true, plannedStartDate: '2025-08-01T10:00:00Z' }]
            }
        ]);
    });

    it('rechaza payload de cambios crudos sin fecha', () => {
        buildPayloadReleaseFreqDOM();

        const ok = loadReleaseFreqV1ChangesPayload(
            [{ changeId: 'CHG1', productionSystem: true, plannedStartDate: '2025-08-01T10:00:00Z' }],
            { years: ['2025'] }
        );

        expect(ok).toBe(false);
        expect(toastModule.showToast).toHaveBeenCalledWith(
            'Invalid Release Frequency v1/changes payload',
            'error'
        );
    });

    it('aplica miembros de pod al dataset actual cuando applyToCurrent=true', () => {
        buildPayloadReleaseFreqDOM();

        releaseFreqData.months = [{
            month: 'Jan 2026',
            rf: 50,
            releases: 2,
            headcount: null,
            calDays: 31
        }];

        const ok = loadReleaseFreqPodMembersPayload(
            [{ psid: '1' }, { psid: '2' }, { psid: '3' }],
            { podId: 'pod-77', applyToCurrent: true }
        );

        expect(ok).toBe(true);
        expect(releaseFreqData.podMembersById['pod-77']).toHaveLength(3);
        expect(releaseFreqData.months[0].headcount).toBe(3);
    });

    it('rechaza loadReleaseFreqPodMembersPayload si no trae miembros', () => {
        buildPayloadReleaseFreqDOM();

        const ok = loadReleaseFreqPodMembersPayload([], { podId: 'pod-1' });

        expect(ok).toBe(false);
        expect(toastModule.showToast).toHaveBeenCalledWith(
            'Invalid pod members payload',
            'error'
        );
    });

    it('carga payload directo y muestra error si no contiene filas', () => {
        buildPayloadReleaseFreqDOM();

        const ok = loadReleaseFreqDataFromPayload(null);

        expect(ok).toBe(false);
        expect(toastModule.showToast).toHaveBeenCalledWith(
            'Invalid Release Frequency payload',
            'error'
        );
    });

    it('reusa la misma carga in-flight para llamadas concurrentes de loadReleaseFreqData', async () => {
        buildNoTreeReleaseFreqDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        let resolveResponse;
        const pending = new Promise((resolve) => {
            resolveResponse = resolve;
        });
        global.fetch.mockReturnValue(pending);

        const first = loadReleaseFreqData();
        const second = loadReleaseFreqData();
        const third = loadReleaseFreqData();

        await Promise.resolve();
        expect(global.fetch).toHaveBeenCalledTimes(1);

        resolveResponse(makeFetchResponse([{
            date: '2025-10',
            pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
            ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
        }]));
        await Promise.all([first, second, third]);

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(releaseFreqData.months).toHaveLength(1);
        expect(releaseFreqData.months[0].month).toBe('Oct 2025');
    });

    it('reusa cache de vista y evita peticiones duplicadas en una segunda carga con misma configuración', async () => {
        buildNoTreeReleaseFreqDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        global.fetch.mockResolvedValueOnce(makeFetchResponse([{
            date: '2025-01',
            pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
            ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
        }]));

        await loadReleaseFreqData();
        await loadReleaseFreqData();

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(releaseFreqData.months).toHaveLength(1);
        expect(releaseFreqData.months[0].month).toBe('Jan 2025');
        expect(document.getElementById('rfTreeContainer')).toBeNull();
    });

    it('evita llamadas duplicadas al expandir repetidamente un pod en menos de 180ms', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const podsPayload = [
            {
                podId: 'pod-a',
                podName: 'Pod Alpha',
                level2: 'CIB Technology',
                level3: 'GPS Technology',
                level4: 'GPSTech Domestic&Emerging',
                level5: 'GPSTech RTP',
                metrics: {
                    pdtppy: {
                        values: {
                            '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                        }
                    }
                }
            }
        ];

        mockFetchByEndpoint({
            '/metrics/release-frequency/v1': [{
                date: '2025-01',
                pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
                ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
            }],
            '/pods/v1': [podsPayload, podsPayload],
            '/pods/v1/pod-a/members': [[{ psid: 'CP001001', name: 'Ada Lovelace' }]]
        });

        await loadReleaseFreqData();
        await wait(300);

        const podButton = await ensurePodNodeVisible('pod:pod-a');
        expect(podButton).not.toBeNull();
        const toggleButton = podButton?.closest('li')?.querySelector('[data-rf-tree-action=\"toggle\"]');
        expect(toggleButton).not.toBeNull();

        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(420);

        const membersCalls = global.fetch.mock.calls
            .map(([url]) => String(url))
            .filter((url) => url.includes('/pods/v1/pod-a/members'));
        expect(membersCalls).toHaveLength(1);
    });

    it('cachea rows de persona y reutiliza consulta de changes para la misma persona', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const podsPayload = [
            {
                podId: 'pod-a',
                podName: 'Pod Alpha',
                level2: 'CIB Technology',
                metrics: {
                    pdtppy: {
                        values: {
                            '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                        }
                    }
                }
            }
        ];
        const yearlyChanges = [
            {
                changeId: 'CHG100',
                plannedStartDate: '2025-01-12T00:00:00Z',
                productionSystem: true
            }
        ];

        mockFetchByEndpoint({
            '/metrics/release-frequency/v1': [{
                date: '2025-01',
                pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
                ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
            }],
            '/pods/v1': [podsPayload, podsPayload],
            '/pods/v1/pod-a/members': [[{ psid: 'CP001001', name: 'Ada Lovelace' }]],
            '/changes/v1': [yearlyChanges]
        });

        await loadReleaseFreqData();
        await wait(420);

        const podButton = await ensurePodNodeVisible('pod:pod-a');
        expect(podButton).not.toBeNull();
        const toggleButton = podButton?.closest('li')?.querySelector('[data-rf-tree-action=\"toggle\"]');
        expect(toggleButton).not.toBeNull();
        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(420);

        const personButton = document.querySelector('button[data-node-type=\"person\"][data-rf-tree-action=\"select\"]');
        expect(personButton).not.toBeNull();
        personButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(260);

        const initialChangesCalls = global.fetch.mock.calls
            .map(([url]) => String(url))
            .filter((url) => url.includes('/changes/v1'))
            .length;
        expect(initialChangesCalls).toBe(1);

        const orgButton = document.querySelector('button[data-node-type=\"org\"][data-rf-tree-action=\"select\"]');
        expect(orgButton).not.toBeNull();
        orgButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(220);

        personButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(260);

        const finalChangesCalls = global.fetch.mock.calls
            .map(([url]) => String(url))
            .filter((url) => url.includes('/changes/v1'))
            .length;
        expect(finalChangesCalls).toBe(initialChangesCalls);
    });

    it('evita recargar miembros al alternar el mismo pod varias veces', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const podsPayload = [
            {
                podId: 'pod-a',
                podName: 'Pod Alpha',
                level2: 'CIB Technology',
                metrics: {
                    pdtppy: {
                        values: {
                            '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                        }
                    }
                }
            }
        ];
        const membersPayload = [{ psid: 'CP001001', name: 'Ada Lovelace' }];

        mockFetchByEndpoint({
            '/metrics/release-frequency/v1': [{
                date: '2025-01',
                pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
                ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
            }],
            '/pods/v1': [podsPayload],
            '/pods/v1/pod-a/members': [membersPayload, membersPayload]
        });

        await loadReleaseFreqData();
        await wait(260);

        const podButton = await ensurePodNodeVisible('pod:pod-a');
        expect(podButton).not.toBeNull();
        const toggleButton = podButton?.closest('li')?.querySelector('[data-rf-tree-action=\"toggle\"]');
        expect(toggleButton).not.toBeNull();

        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(260);

        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(240);

        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(260);

        const membersCalls = global.fetch.mock.calls
            .map(([url]) => String(url))
            .filter((url) => url.includes('/pods/v1/pod-a/members'))
            .length;
        expect(membersCalls).toBe(1);
    });

    it('deduplica llamadas al seleccionar el mismo pod en menos de 180ms', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const treePayload = [
            {
                podId: 'pod-a',
                podName: 'Pod Alpha',
                level2: 'CIB Technology',
                metrics: {
                    pdtppy: {
                        values: {
                            '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                        }
                    }
                }
            }
        ];
        const podPayload = {
            podId: 'pod-a',
            podName: 'Pod Alpha',
            metrics: {
                pdtppy: {
                    values: {
                        '2025-01': { value: 75.4, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                    }
                }
            }
        };

        mockFetchByEndpoint({
            '/metrics/release-frequency/v1': [{
                date: '2025-01',
                pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
                ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
            }],
            '/pods/v1': [treePayload],
            '/pods/v1/pod-a': [podPayload]
        });

        await loadReleaseFreqData();
        await wait(360);

        const podButton = await ensurePodNodeVisible('pod:pod-a');
        expect(podButton).not.toBeNull();

        podButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        podButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(260);

        expect(countFetchCalls('/pods/v1/pod-a')).toBe(1);
        expect(releaseFreqData.tree?.selected).toMatchObject({ type: 'pod', id: 'pod-a' });
    });

    it('no vuelve a descargar /pods/v1/{podId} al reseleccionar el mismo pod', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const treePayload = [
            {
                podId: 'pod-a',
                podName: 'Pod Alpha',
                metrics: {
                    pdtppy: {
                        values: {
                            '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                        }
                    }
                }
            }
        ];
        const podPayload = {
            podId: 'pod-a',
            podName: 'Pod Alpha',
            metrics: {
                pdtppy: {
                    values: {
                        '2025-01': { value: 75.4, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                    }
                }
            }
        };

        mockFetchByEndpoint({
            '/metrics/release-frequency/v1': [{
                date: '2025-01',
                pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
                ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
            }],
            '/pods/v1': [treePayload],
            '/pods/v1/pod-a': [podPayload]
        });

        await loadReleaseFreqData();
        await wait(360);

        const podButton = await ensurePodNodeVisible('pod:pod-a');
        expect(podButton).not.toBeNull();

        podButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(260);

        const callsAfterFirstSelection = countFetchCalls('/pods/v1/pod-a');
        expect(callsAfterFirstSelection).toBe(1);

        podButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(260);

        expect(countFetchCalls('/pods/v1/pod-a')).toBe(callsAfterFirstSelection);
        expect(releaseFreqData.tree?.selected).toMatchObject({ type: 'pod', id: 'pod-a' });
    });

    it('distingue el cache de /pods/v1/{podId}/changes por años', async () => {
        const podChangesBy2025 = [
            { changeId: 'CHG-A', plannedStartDate: '2025-01-05T00:00:00Z', productionSystem: true }
        ];
        const podChangesBy2026 = [
            { changeId: 'CHG-B', plannedStartDate: '2026-01-10T00:00:00Z', productionSystem: true }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse({
                query: { podId: 'pod-a', fields: ['changeId'] },
                changes: podChangesBy2025
            }))
            .mockResolvedValueOnce(makeFetchResponse({
                query: { podId: 'pod-a', fields: ['changeId'] },
                changes: podChangesBy2025
            }))
            .mockResolvedValueOnce(makeFetchResponse({
                query: { podId: 'pod-a', fields: ['changeId'] },
                changes: podChangesBy2026
            }));

        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false,
            fields: ['changeId']
        });
        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false,
            fields: ['changeId']
        });
        expect(global.fetch).toHaveBeenCalledTimes(1);

        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2026'],
            includeMembersHeadcount: false,
            fields: ['changeId']
        });
        expect(global.fetch).toHaveBeenCalledTimes(2);

        const firstCallUrl = String(global.fetch.mock.calls[0]?.[0] || '');
        const secondYearCallUrl = String(global.fetch.mock.calls[1]?.[0] || '');
        const parseAfter = (url) => {
            try {
                return new URL(url).searchParams.get('afterDateTime');
            } catch (_err) {
                return null;
            }
        };

        expect(parseAfter(firstCallUrl)).toContain('2025-01-01T00:00:00Z');
        expect(parseAfter(secondYearCallUrl)).toContain('2026-01-01T00:00:00Z');
    });

    it('vence la cache de /pods/v1/{podId}/changes tras TTL y reconsulta', async () => {
        const now = Date.now();
        const ttlMs = 5 * 60 * 1000;
        const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(now);

        global.fetch.mockResolvedValue(makeFetchResponse({
            query: {
                podId: 'pod-a',
                fields: ['changeId']
            },
            changes: [
                { changeId: 'CHG-1', plannedStartDate: '2025-01-10T00:00:00Z', productionSystem: true }
            ]
        }));

        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false,
            fields: ['changeId']
        });
        const initialCallCount = global.fetch.mock.calls.length;
        expect(initialCallCount).toBe(1);

        nowSpy.mockReturnValue(now + ttlMs - 1);
        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false,
            fields: ['changeId']
        });
        expect(global.fetch).toHaveBeenCalledTimes(initialCallCount);

        global.fetch.mockResolvedValueOnce(makeFetchResponse({
            query: {
                podId: 'pod-a',
                fields: ['changeId']
            },
            changes: [
                { changeId: 'CHG-2', plannedStartDate: '2025-01-11T00:00:00Z', productionSystem: true }
            ]
        }));

        nowSpy.mockReturnValue(now + ttlMs + 1);
        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false,
            fields: ['changeId']
        });
        expect(global.fetch).toHaveBeenCalledTimes(initialCallCount + 1);

        nowSpy.mockRestore();
    });

    it('distingue el cache de /pods/v1/{podId}/changes por campos solicitados', async () => {
        const podChanges = [
            { changeId: 'CHG-1', plannedStartDate: '2025-01-10T00:00:00Z', productionSystem: true }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(podChanges))
            .mockResolvedValueOnce(makeFetchResponse(podChanges));

        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false,
            fields: ['changeId']
        });
        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false,
            fields: ['changeId', 'plannedStartDate']
        });

        const firstCallUrl = String(global.fetch.mock.calls[0]?.[0] || '');
        const secondCallUrl = String(global.fetch.mock.calls[1]?.[0] || '');
        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(firstCallUrl).toContain('fields=changeId');
        expect(secondCallUrl).toContain('fields=changeId');
        expect(secondCallUrl).toContain('fields=plannedStartDate');
        expect(firstCallUrl).not.toBe(secondCallUrl);
    });

    it('deduplica /pods/v1/{podId}/changes con campos en distinto orden', async () => {
        global.fetch.mockResolvedValueOnce(makeFetchResponse([
            { changeId: 'CHG-1', plannedStartDate: '2025-01-10T00:00:00Z', productionSystem: true }
        ]));

        const [first, second] = await Promise.all([
            fetchReleaseFreqPodChangesById('pod-a', {
                years: ['2025'],
                includeMembersHeadcount: false,
                fields: ['plannedStartDate', 'changeId']
            }),
            fetchReleaseFreqPodChangesById('pod-a', {
                years: ['2025'],
                includeMembersHeadcount: false,
                fields: ['changeId', 'plannedStartDate']
            })
        ]);
        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(first.rows).toHaveLength(1);
        expect(second.rows).toEqual(first.rows);
    });

    it('deduplica llamadas concurrentes de /pods/v1/{podId}/changes sin duplicar endpoint', async () => {
        const podChanges = [
            { changeId: 'CHG-1', plannedStartDate: '2025-01-10T00:00:00Z', productionSystem: true }
        ];

        global.fetch.mockResolvedValueOnce(makeFetchResponse(podChanges));

        const [first, second] = await Promise.all([
            fetchReleaseFreqPodChangesById('pod-a', {
                years: ['2025'],
                includeMembersHeadcount: false,
                fields: ['changeId']
            }),
            fetchReleaseFreqPodChangesById('pod-a', {
                years: ['2025'],
                includeMembersHeadcount: false,
                fields: ['changeId']
            })
        ]);

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(first.rows).toHaveLength(1);
        expect(second.rows).toEqual(first.rows);
    });

    it('descarta respuestas de carga obsoleta cuando cambia la configuración rápidamente', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const oldPayload = [{
            date: '2024-12',
            pdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 },
            ytdPdtppy: { value: 58.87, headcount: 4, calendarDays: 31, releasesCount: 2 }
        }];
        const newPayload = [{
            date: '2025-01',
            pdtppy: { value: 75.4, headcount: 5, calendarDays: 31, releasesCount: 2 },
            ytdPdtppy: { value: 75.4, headcount: 5, calendarDays: 31, releasesCount: 2 }
        }];

        global.fetch = vi.fn(async (url) => {
            const textUrl = String(url);

            if (textUrl.includes('/metrics/release-frequency/v1') && textUrl.includes('dateFrom=2024')) {
                await new Promise(resolve => setTimeout(resolve, 120));
                return makeFetchResponse(oldPayload);
            }

            if (textUrl.includes('/metrics/release-frequency/v1') && textUrl.includes('dateFrom=2025')) {
                return makeFetchResponse(newPayload);
            }

            throw new Error(`No mock configured for endpoint: ${textUrl}`);
        });

        ensureCheckboxYearSelection(['2024']);
        const firstLoad = loadReleaseFreqData();

        ensureCheckboxYearSelection(['2025']);
        const secondLoad = loadReleaseFreqData();

        await secondLoad;
        await firstLoad;

        expect(releaseFreqData.months[0].month).toBe('Jan 2025');
        expect(global.fetch).toHaveBeenCalledTimes(3);
        expect(countFetchCalls('/metrics/release-frequency/v1')).toBe(2);
    });

    it('no persiste estado stale cuando una carga posterior reemplaza el resultado', async () => {
        buildReleaseFreqTreeTestDOM();
        releaseFreqData.releaseFrequencyV1 = null;
        releaseFreqData.months = [];
        global.localStorage.getItem.mockImplementation(() => null);

        const oldV1Payload = [{
            date: '2024-01',
            pdtppy: { value: 58.87, headcount: 5, calendarDays: 31, releasesCount: 2 },
            ytdPdtppy: { value: 58.87, headcount: 5, calendarDays: 31, releasesCount: 2 }
        }];

        global.fetch = vi.fn(async (url) => {
            const textUrl = String(url);

            if (textUrl.includes('/metrics/release-frequency/v1') && textUrl.includes('dateFrom=2024-01')) {
                await wait(140);
                return makeFetchResponse(oldV1Payload);
            }

            if (textUrl.includes('/metrics/release-frequency/v1') && textUrl.includes('dateFrom=2025-01')) {
                return makeFetchResponse({ error: 'forced failure' }, 500);
            }

            if (textUrl.includes('/pods/v1-metrics') || textUrl.includes('/pods/v1/')) {
                return makeFetchResponse([]);
            }

            return makeFetchResponse([]);
        });

        ensureCheckboxYearSelection(['2024']);
        const staleLoad = loadReleaseFreqData();

        ensureCheckboxYearSelection(['2025']);
        const currentLoad = loadReleaseFreqData();

        await currentLoad;
        await staleLoad;

        expect(releaseFreqData.releaseFrequencyV1).toBeNull();
        expect(releaseFreqData.months).toBeDefined();
        expect(releaseFreqData.months.length).toBeGreaterThan(0);
        expect(countFetchCalls('/metrics/release-frequency/v1')).toBeGreaterThan(1);
    });

    it('comparte cache de jerarquía de pods entre cambios de años para evitar /pods/v1 repetidas', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const metricPayload2025 = [{
            date: '2025-08',
            pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
            ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
        }];
        const metricPayload2026 = [{
            date: '2026-01',
            pdtppy: { value: 80, headcount: 500, calendarDays: 31, releasesCount: 300 },
            ytdPdtppy: { value: 60.1, headcount: 500, calendarDays: 31, releasesCount: 320 }
        }];
        const treePayload = [
            {
                podId: 'pod-a',
                podName: 'Pod Alpha',
                metrics: {
                    pdtppy: {
                        values: {
                            '2025-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                        }
                    }
                }
            }
        ];

        mockFetchByEndpoint({
            '/metrics/release-frequency/v1': [metricPayload2025, metricPayload2026],
            '/pods/v1': [treePayload]
        });

        ensureCheckboxYearSelection(['2025']);
        await loadReleaseFreqData();
        const podsCallsAfterFirstLoad = countFetchCalls('/pods/v1');
        expect(podsCallsAfterFirstLoad).toBe(1);

        ensureCheckboxYearSelection(['2026']);
        await loadReleaseFreqData();
        expect(countFetchCalls('/pods/v1')).toBe(1);
        expect(releaseFreqData.podsV1).toEqual(treePayload);
    });
}); 
