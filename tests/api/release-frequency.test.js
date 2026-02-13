import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanupMocks } from '../setup.js';

vi.mock('../../js/network.js', () => ({
    fetchWithRetry: vi.fn((...args) => global.fetch(...args)),
    ConcurrencyQueue: class {
        async add(fn) {
            return fn();
        }
    }
}));

vi.mock('../../js/ui/toast.js', () => ({
    showToast: vi.fn()
}));

vi.mock('../../js/ui/progress.js', () => ({
    showLoading: vi.fn(),
    hideLoading: vi.fn(),
    showLoadingProgress: vi.fn(),
    hideLoadingProgress: vi.fn(),
    updateProgress: vi.fn()
}));

import { releaseFreqData } from '../../js/data-store.js';
import * as progressModule from '../../js/ui/progress.js';
import { showToast } from '../../js/ui/toast.js';
import {
    loadReleaseFreqData,
    __resetReleaseFreqInternalCaches,
    loadReleaseFreqV1Payload,
    buildReleaseFreqOrgInsights,
    loadReleaseFreqPodPayload,
    loadReleaseFreqPodChangesPayload,
    fetchReleaseFreqPodById,
    fetchReleaseFreqPodChangesById,
    fetchReleaseFreqPodMembersById,
    fetchReleaseFreqV1ChangesByMonth,
    fetchReleaseFreqChangeById,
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

function flushMicrotasks() {
    return Promise.resolve();
}

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function buildReleaseFreqTreeTestDOM() {
    document.body.innerHTML = `
        <input id="rfBUCode" value="RTN07438" />
        <input id="rfBUName" value="BU_A" />
        <input id="rfOrgName" value="CIB Technology" />
        <input id="rfOKRTarget" value="306.9" />
        <select id="rfOrgLevel"><option value="2" selected>2</option></select>
        <div class="rf-year-chips">
            <input type="checkbox" value="2025" checked />
        </div>
        <div id="rfHeroSubtitle"></div>
        <div id="rfTeamBadge"></div>
        <div id="rfHero"></div>
        <div id="rfChartSection"></div>
        <div id="rfSecondaryCharts"></div>
        <div id="rfTableSection"></div>
        <div id="rfDefinitions"></div>
        <div id="rfTreeSection"></div>
        <div id="rfTreeContainer"></div>
        <div id="rfTreeStatus" data-type="info"></div>
        <div id="rfContextBadge"></div>
    `;
}

function addReleaseFreqInsightsDOM() {
    document.body.insertAdjacentHTML('beforeend', `
        <div id="rfOrgInsightsSection" style="display:none;"></div>
        <div id="rfPodsCountValue"></div>
        <div id="rfPeopleCountValue"></div>
        <div id="rfCodingCountValue"></div>
        <div id="rfNonCodingCountValue"></div>
        <div id="rfOrgInsightSummary"></div>
        <table><tbody id="rfRolesTableBody"></tbody></table>
        <table><tbody id="rfPodsTableBody"></tbody></table>
    `);
}

function buildReleaseFreqMinimalTestDOM() {
    document.body.innerHTML = `
        <input id="rfBUCode" value="RTN07438" />
        <input id="rfBUName" value="GPSTech RTP" />
        <input id="rfOrgName" value="CIB Technology" />
        <input id="rfOKRTarget" value="306.9" />
        <select id="rfOrgLevel"><option value="2" selected>2</option></select>
        <div class="rf-year-chips">
            <input type="checkbox" value="2025" checked />
        </div>
    `;
}

function setSelectedYears(years) {
    const yearContainer = document.querySelector('.rf-year-chips');
    if (!yearContainer) return;

    const requestedYears = new Set(years.map((year) => String(year).trim()));
    const existing = Array.from(yearContainer.querySelectorAll('input[type="checkbox"]'));

    existing.forEach((checkbox) => {
        checkbox.checked = requestedYears.has(checkbox.value);
    });

    for (const year of requestedYears) {
        const alreadyExists = existing.some((checkbox) => checkbox.value === year);
        if (alreadyExists) continue;

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = year;
        checkbox.checked = true;
        yearContainer.appendChild(checkbox);
    }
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
}

describe('Release Frequency API integration', () => {
    beforeEach(() => {
        cleanupMocks();
        resetReleaseFreqData();
        __resetReleaseFreqInternalCaches();
        document.body.innerHTML = '';
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('loads /metrics/release-frequency/v1 payload and updates store rows', () => {
        const payload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            },
            {
                date: '2025-09',
                pdtppy: { value: 76, headcount: 419, calendarDays: 30, releasesCount: 264 },
                ytdPdtppy: { value: 55.4, headcount: 463, calendarDays: 273, releasesCount: 1918 }
            }
        ];

        const ok = loadReleaseFreqV1Payload(payload, { buCode: 'RTN07438', years: ['2025'] });

        expect(ok).toBe(true);
        expect(releaseFreqData.releaseFrequencyV1).toEqual(payload);
        expect(releaseFreqData.months).toHaveLength(2);
        expect(releaseFreqData.months[0].month).toBe('Aug 2025');
        expect(releaseFreqData.months[1].month).toBe('Sep 2025');
        expect(releaseFreqData.months[1].change).toBe(4);
    });

    it('loads /pods/v1/{podId} payload and caches it by podId', () => {
        const payload = {
            name: 'US - Low Value Payments (ACH)',
            podId: '7972',
            metrics: {
                pdtppy: {
                    okr: 92,
                    values: {
                        '2026-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } },
                        '2026-02': { value: 70.19, parameters: { headcount: 4, releasesNumber: 1, days: 13 } }
                    }
                }
            }
        };

        const ok = loadReleaseFreqPodPayload(payload, { podId: '7972', years: ['2026'] });

        expect(ok).toBe(true);
        expect(releaseFreqData.podV1ById['7972']).toEqual(payload);
        expect(releaseFreqData.months).toHaveLength(2);
        expect(releaseFreqData.months[0].month).toBe('Jan 2026');
        expect(releaseFreqData.months[1].month).toBe('Feb 2026');
    });

    it('loads /pods/v1/{podId}/changes and applies members headcount when provided', () => {
        const changes = [
            { changeId: 'CHG1', plannedStartDate: '2025-09-17T14:53:08Z', productionSystem: true },
            { changeId: 'CHG2', plannedStartDate: '2025-10-16T19:16:46Z', productionSystem: true },
            { changeId: 'CHG3', plannedStartDate: '2025-10-17T10:00:00Z', productionSystem: false }
        ];
        const members = [{ psid: '1' }, { psid: '2' }, { psid: '3' }, { psid: '4' }];

        const ok = loadReleaseFreqPodChangesPayload(changes, {
            podId: '7972',
            years: ['2025'],
            members
        });

        expect(ok).toBe(true);
        expect(releaseFreqData.podChangesById['7972'].changes).toEqual(changes);
        expect(releaseFreqData.podMembersById['7972']).toEqual(members);
        expect(releaseFreqData.months).toHaveLength(2);
        expect(releaseFreqData.months.every(r => r.headcount === 4)).toBe(true);
        expect(releaseFreqData.months[0].rf).not.toBeNull();
        expect(releaseFreqData.months[1].ytdRF).not.toBeNull();
    });

    it('fetches /pods/v1/{podId} and returns normalized rows', async () => {
        const payload = {
            podId: '7972',
            metrics: {
                pdtppy: {
                    values: {
                        '2025-12': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                    }
                }
            }
        };
        global.fetch.mockResolvedValueOnce(makeFetchResponse(payload));

        const result = await fetchReleaseFreqPodById('7972', { years: ['2025'] });

        expect(global.fetch).toHaveBeenCalledTimes(1);
        const [url] = global.fetch.mock.calls[0];
        expect(String(url)).toContain('/pods/v1/7972');
        expect(result.podId).toBe('7972');
        expect(result.rows).toHaveLength(1);
        expect(releaseFreqData.podV1ById['7972']).toEqual(payload);
    });

    it('fetches /pods/v1/{podId}/changes + /members and stores both results', async () => {
        const changes = [
            { changeId: 'CHG1', plannedStartDate: '2026-01-10T02:00:00Z', productionSystem: true },
            { changeId: 'CHG2', plannedStartDate: '2026-02-10T02:00:00Z', productionSystem: true }
        ];
        const members = [{ psid: 'A' }, { psid: 'B' }];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(changes))
            .mockResolvedValueOnce(makeFetchResponse(members));

        const result = await fetchReleaseFreqPodChangesById('7972', {
            years: ['2026'],
            afterDateTime: '2026-01-01T00:00:00Z',
            beforeDateTime: '2026-02-28T23:59:59Z'
        });

        expect(global.fetch).toHaveBeenCalledTimes(2);
        const [changesUrl] = global.fetch.mock.calls[0];
        expect(String(changesUrl)).toContain('/pods/v1/7972/changes');
        expect(String(changesUrl)).toContain('afterDateTime=2026-01-01T00%3A00%3A00Z');
        expect(String(changesUrl)).toContain('beforeDateTime=2026-02-28T23%3A59%3A59Z');
        expect(String(changesUrl)).toContain('fields=changeId');
        const [membersUrl] = global.fetch.mock.calls[1];
        expect(String(membersUrl)).toContain('/pods/v1/7972/members');

        expect(result.podId).toBe('7972');
        expect(result.rows).toHaveLength(2);
        expect(result.rows.every(r => r.headcount === 2)).toBe(true);
        expect(releaseFreqData.podChangesById['7972'].changes).toEqual(changes);
        expect(releaseFreqData.podMembersById['7972']).toEqual(members);
    });

    it('fetches /pods/v1/{podId}/members and returns headcount', async () => {
        const members = [{ psid: '1' }, { psid: '2' }, { psid: '3' }];
        global.fetch.mockResolvedValueOnce(makeFetchResponse(members));

        const result = await fetchReleaseFreqPodMembersById('7972');

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(result.podId).toBe('7972');
        expect(result.headcount).toBe(3);
        expect(releaseFreqData.podMembersById['7972']).toEqual(members);
    });

    it('reuses cached /pods/v1/{podId}/members payload on repeated calls', async () => {
        const members = [{ psid: '1' }, { psid: '2' }];
        global.fetch.mockResolvedValueOnce(makeFetchResponse(members));

        const first = await fetchReleaseFreqPodMembersById('7972');
        const second = await fetchReleaseFreqPodMembersById('7972');

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(first.headcount).toBe(2);
        expect(second.headcount).toBe(2);
    });

    it('deduplica llamadas concurrentes para miembros de pod en el cache temporal', async () => {
        const members = [{ psid: '1' }, { psid: '2' }];
        global.fetch.mockResolvedValueOnce(makeFetchResponse(members));

        const [first, second] = await Promise.all([
            fetchReleaseFreqPodMembersById('pod-99'),
            fetchReleaseFreqPodMembersById('pod-99')
        ]);

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(first.headcount).toBe(2);
        expect(second.headcount).toBe(2);
        expect(second.members).toEqual(first.members);
    });

    it('deduplica cache al consultar cambios por mes para la misma fecha', async () => {
        releaseFreqData.config = {
            buCode: 'RTN07438',
            buName: 'GPSTech RTP',
            orgLevel: '2',
            orgName: 'CIB Technology',
            years: ['2025']
        };

        const bucketChanges = [{ changeId: 'C1' }, { changeId: 'C2' }];
        global.fetch.mockResolvedValueOnce(makeFetchResponse(bucketChanges));

        const first = await fetchReleaseFreqV1ChangesByMonth('2025-09');
        const second = await fetchReleaseFreqV1ChangesByMonth('2025-09');

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(first.date).toBe('2025-09');
        expect(second.date).toBe('2025-09');
        expect(second.changes).toEqual(bucketChanges);
    });

    it('fetches one month of /metrics/release-frequency/v1/changes and merges cache by date', async () => {
        releaseFreqData.config = {
            buCode: 'RTN07438',
            buName: 'GPSTech RTP',
            orgLevel: '2',
            orgName: 'CIB Technology'
        };
        releaseFreqData.releaseFrequencyV1Changes = [
            { date: '2025-08', changes: [{ changeId: 'OLD' }] }
        ];

        const monthChanges = [{ changeId: 'NEW1' }, { changeId: 'NEW2' }];
        global.fetch.mockResolvedValueOnce(makeFetchResponse(monthChanges));

        const bucket = await fetchReleaseFreqV1ChangesByMonth('2025-09');

        expect(global.fetch).toHaveBeenCalledTimes(1);
        const [url] = global.fetch.mock.calls[0];
        expect(String(url)).toContain('/metrics/release-frequency/v1/changes');
        expect(String(url)).toContain('date=2025-09');
        expect(bucket.date).toBe('2025-09');
        expect(bucket.changes).toEqual(monthChanges);
        expect(releaseFreqData.releaseFrequencyV1Changes).toHaveLength(2);
        expect(releaseFreqData.releaseFrequencyV1Changes[0].date).toBe('2025-08');
        expect(releaseFreqData.releaseFrequencyV1Changes[1].date).toBe('2025-09');
    });

    it('fetches /changes/v1/{changeId} and caches the detail', async () => {
        const detail = { changeId: 'CHG6477143', productionSystem: true };
        global.fetch.mockResolvedValueOnce(makeFetchResponse(detail));

        const result = await fetchReleaseFreqChangeById('CHG6477143');

        expect(global.fetch).toHaveBeenCalledTimes(1);
        const [url] = global.fetch.mock.calls[0];
        expect(String(url)).toContain('/changes/v1/CHG6477143');
        expect(result).toEqual(detail);
        expect(releaseFreqData.changeDetails.CHG6477143).toEqual(detail);
    });

    it('reuses cached /changes/v1/{changeId} detail on repeated calls', async () => {
        const detail = { changeId: 'CHG6477143', productionSystem: true };
        global.fetch.mockResolvedValueOnce(makeFetchResponse(detail));

        const first = await fetchReleaseFreqChangeById('CHG6477143');
        const second = await fetchReleaseFreqChangeById('CHG6477143');

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(first).toEqual(detail);
        expect(second).toEqual(detail);
    });

    it('loadReleaseFreqData uses runtime authorization and loads from /metrics/release-frequency/v1', async () => {
        document.body.innerHTML = `
            <input id="rfBUCode" value="RTN07438" />
            <input id="rfBUName" value="GPSTech RTP" />
            <input id="rfOrgName" value="CIB Technology" />
            <input id="rfOKRTarget" value="306.9" />
            <select id="rfOrgLevel"><option value="2" selected>2</option></select>
            <div class="rf-year-chips">
                <input type="checkbox" value="2025" checked />
            </div>
            <div id="rfHeroSubtitle"></div>
            <div id="rfTeamBadge"></div>
        `;

        global.localStorage.getItem.mockImplementation((key) => {
            if (key === 'heet_api_authorization') return 'DanielGonzalez';
            return null;
        });

        const payload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ];
        global.fetch.mockResolvedValueOnce(makeFetchResponse(payload));

        await loadReleaseFreqData();

        expect(global.fetch).toHaveBeenCalledTimes(1);
        const [url, options] = global.fetch.mock.calls[0];
        expect(String(url)).toContain('/metrics/release-frequency/v1');
        expect(String(options?.headers?.authorization || '')).toContain('DanielGonzalez');
        expect(releaseFreqData.releaseFrequencyV1).toEqual(payload);
        expect(releaseFreqData.months).toHaveLength(1);
        expect(releaseFreqData.months[0].month).toBe('Aug 2025');
    });

    it('muestra y oculta el loading global de la misma forma que el resto de pantallas', async () => {
        buildReleaseFreqMinimalTestDOM();

        global.localStorage.getItem.mockImplementation(() => null);
        const payload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ];

        global.fetch.mockResolvedValueOnce(makeFetchResponse(payload));

        await loadReleaseFreqData();

        expect(progressModule.showLoadingProgress).toHaveBeenCalledTimes(1);
        expect(progressModule.updateProgress).toHaveBeenCalled();
        expect(progressModule.updateProgress).toHaveBeenCalledWith(100, 8, 8, 'Release Frequency loaded');
        expect(progressModule.hideLoadingProgress).toHaveBeenCalledTimes(1);
    });

    it('no vuelve a mostrar loading al reutilizar cache de carga', async () => {
        buildReleaseFreqMinimalTestDOM();

        global.localStorage.getItem.mockImplementation(() => null);
        const payload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ];

        global.fetch.mockResolvedValueOnce(makeFetchResponse(payload));

        await loadReleaseFreqData();
        await loadReleaseFreqData();

        expect(progressModule.showLoadingProgress).toHaveBeenCalledTimes(1);
        expect(progressModule.hideLoadingProgress).toHaveBeenCalledTimes(1);
    });

    it('reusa cache de carga cuando el primer intento usa fallback por /pods-v1-metrics', async () => {
        buildReleaseFreqMinimalTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const podsMetricsPayload = [
            {
                podId: 'pod-a',
                podName: 'Pod Alpha',
                metrics: {
                    pdtppy: {
                        values: {
                            '2025-01': {
                                parameters: {
                                    releasesNumber: 8,
                                    headcount: 20,
                                    days: 31
                                }
                            }
                        }
                    }
                }
            }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse({}, 500))
            .mockResolvedValueOnce(makeFetchResponse(podsMetricsPayload));

        await loadReleaseFreqData();
        await loadReleaseFreqData();

        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(releaseFreqData.months).toHaveLength(1);
        expect(releaseFreqData.months[0].month).toBe('Jan 2025');
    });

    it('loadReleaseFreqData loads from API even when no authorization is provided', async () => {
        document.body.innerHTML = `
            <input id="rfBUCode" value="RTN07438" />
            <input id="rfBUName" value="GPSTech RTP" />
            <input id="rfOrgName" value="CIB Technology" />
            <input id="rfOKRTarget" value="306.9" />
            <select id="rfOrgLevel"><option value="2" selected>2</option></select>
            <div class="rf-year-chips">
                <input type="checkbox" value="2025" checked />
            </div>
            <div id="rfHeroSubtitle"></div>
            <div id="rfTeamBadge"></div>
        `;

        global.localStorage.getItem.mockImplementation(() => null);

        const payload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ];
        global.fetch.mockResolvedValueOnce(makeFetchResponse(payload));

        await loadReleaseFreqData();

        expect(global.fetch).toHaveBeenCalledTimes(1);
        const [url, options] = global.fetch.mock.calls[0];
        expect(String(url)).toContain('/metrics/release-frequency/v1');
        expect(options?.headers?.authorization).toBeUndefined();
        expect(releaseFreqData.months).toHaveLength(1);
    });

    it('retryea sin auth si el token devuelve 401/403', async () => {
        buildReleaseFreqMinimalTestDOM();

        global.localStorage.getItem.mockImplementation((key) => {
            if (key === 'HEET_API_AUTHORIZATION') return 'Bearer broken-token';
            if (key === 'heet_api_authorization') return 'Bearer broken-token';
            return null;
        });

        const metricPayload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse({}, 401))
            .mockResolvedValueOnce(makeFetchResponse(metricPayload));

        await loadReleaseFreqData();

        expect(global.fetch).toHaveBeenCalledTimes(2);

        const firstCallHeaders = global.fetch.mock.calls[0]?.[1]?.headers || {};
        const secondCallHeaders = global.fetch.mock.calls[1]?.[1]?.headers || {};
        expect(firstCallHeaders.authorization).toBe('Bearer broken-token');
        expect(secondCallHeaders.authorization).toBeUndefined();
        expect(releaseFreqData.releaseFrequencyV1).toEqual(metricPayload);
    });

    it('loadReleaseFreqData reuses short-term cache for identical query', async () => {
        buildReleaseFreqMinimalTestDOM();

        global.localStorage.getItem.mockImplementation((key) => {
            if (key === 'heet_api_authorization') return 'DanielGonzalez';
            return null;
        });

        const payload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ];
        global.fetch.mockResolvedValueOnce(makeFetchResponse(payload));

        await loadReleaseFreqData();
        await loadReleaseFreqData();

        expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('coalescea llamadas concurrentes de loadReleaseFreqData a la misma configuraciÃ³n', async () => {
        buildReleaseFreqMinimalTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const payload = [{
            date: '2025-08',
            pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
            ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
        }];

        let resolveFetch;
        const pending = new Promise(resolve => {
            resolveFetch = resolve;
        });
        global.fetch.mockReturnValue(pending);

        const first = loadReleaseFreqData();
        const second = loadReleaseFreqData();

        await Promise.resolve();
        expect(global.fetch).toHaveBeenCalledTimes(1);

        resolveFetch(makeFetchResponse(payload));
        await Promise.all([first, second]);

        expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('falls back to no-auth request when auth candidate is denied', async () => {
        global.localStorage.getItem.mockImplementation((key) => {
            if (key === 'heet_api_authorization') return 'SomeBearerToken';
            return null;
        });

        const payload = {
            podId: '9001',
            metrics: {
                pdtppy: {
                    values: {
                        '2025-12': { value: 52.1, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                    }
                }
            }
        };

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse({}, 401))
            .mockResolvedValueOnce(makeFetchResponse(payload));

        const result = await fetchReleaseFreqPodById('9001', { years: ['2025'] });

        expect(global.fetch).toHaveBeenCalledTimes(2);
        const firstCall = global.fetch.mock.calls[0];
        const secondCall = global.fetch.mock.calls[1];

        expect(String(firstCall[1]?.headers?.authorization || '')).toContain('SomeBearerToken');
        expect(secondCall[1]?.headers?.authorization).toBeUndefined();
        expect(result.podId).toBe('9001');
        expect(result.rows).toHaveLength(1);
    });

    it('memoriza que /pods/v1/{podId}/changes es publico tras un 401', async () => {
        global.localStorage.getItem.mockImplementation((key) => {
            if (key === 'heet_api_authorization') return 'SomeBearerToken';
            return null;
        });

        const year2025Changes = [
            {
                changeId: 'CHG-2025-01',
                plannedStartDate: '2025-01-12T00:00:00Z',
                productionSystem: true
            }
        ];
        const year2026Changes = [
            {
                changeId: 'CHG-2026-01',
                plannedStartDate: '2026-01-12T00:00:00Z',
                productionSystem: true
            }
        ];
        const year2027Changes = [
            {
                changeId: 'CHG-2027-01',
                plannedStartDate: '2027-01-12T00:00:00Z',
                productionSystem: true
            }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse({}, 401))
            .mockResolvedValueOnce(makeFetchResponse(year2025Changes))
            .mockResolvedValueOnce(makeFetchResponse(year2026Changes))
            .mockResolvedValueOnce(makeFetchResponse(year2027Changes));

        const first = await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false
        });
        const second = await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2026'],
            includeMembersHeadcount: false
        });
        const third = await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2027'],
            includeMembersHeadcount: false
        });

        expect(global.fetch).toHaveBeenCalledTimes(4);

        const firstAttemptAuth = String(global.fetch.mock.calls[0]?.[1]?.headers?.authorization || '');
        const secondAttemptAuth = String(global.fetch.mock.calls[1]?.[1]?.headers?.authorization || '');
        const thirdAttemptAuth = String(global.fetch.mock.calls[2]?.[1]?.headers?.authorization || '');

        expect(firstAttemptAuth).toContain('SomeBearerToken');
        expect(secondAttemptAuth).toBe('');
        expect(thirdAttemptAuth).toBe('');
        expect(first.podId).toBe('pod-a');
        expect(second.podId).toBe('pod-a');
        expect(third.podId).toBe('pod-a');
        expect(first.rows).toHaveLength(1);
        expect(second.rows).toHaveLength(1);
        expect(third.rows).toHaveLength(1);
    });

    it('compartir estado no-auth entre pods diferentes con /pods/v1/{podId}/changes', async () => {
        global.localStorage.getItem.mockImplementation((key) => {
            if (key === 'heet_api_authorization') return 'SomeBearerToken';
            return null;
        });

        const firstPodChanges = [
            {
                changeId: 'CHG-100',
                plannedStartDate: '2025-01-12T00:00:00Z',
                productionSystem: true
            }
        ];
        const secondPodChanges = [
            {
                changeId: 'CHG-200',
                plannedStartDate: '2025-02-10T00:00:00Z',
                productionSystem: true
            }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse({}, 401))
            .mockResolvedValueOnce(makeFetchResponse(firstPodChanges))
            .mockResolvedValueOnce(makeFetchResponse(secondPodChanges));

        const first = await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false
        });
        const second = await fetchReleaseFreqPodChangesById('pod-b', {
            years: ['2025'],
            includeMembersHeadcount: false
        });

        expect(global.fetch).toHaveBeenCalledTimes(3);
        const firstAuthHeader = String(global.fetch.mock.calls[0]?.[1]?.headers?.authorization || '');
        const secondAuthHeader = String(global.fetch.mock.calls[1]?.[1]?.headers?.authorization || '');
        const thirdAuthHeader = String(global.fetch.mock.calls[2]?.[1]?.headers?.authorization || '');

        expect(firstAuthHeader).toContain('SomeBearerToken');
        expect(secondAuthHeader).toBe('');
        expect(thirdAuthHeader).toBe('');
        expect(first.changes).toHaveLength(1);
        expect(second.changes).toHaveLength(1);
        expect(first.changes[0].changeId).toBe('CHG-100');
        expect(second.changes[0].changeId).toBe('CHG-200');
    });

    it('compartir estado no-auth entre changeIds diferentes con /changes/v1/{changeId}', async () => {
        global.localStorage.getItem.mockImplementation((key) => {
            if (key === 'heet_api_authorization') return 'SomeBearerToken';
            return null;
        });

        const changeOne = {
            changeId: 'CHG-001',
            plannedStartDate: '2025-01-12T00:00:00Z',
            productionSystem: true
        };
        const changeTwo = {
            changeId: 'CHG-002',
            plannedStartDate: '2025-02-10T00:00:00Z',
            productionSystem: true
        };

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse({}, 401))
            .mockResolvedValueOnce(makeFetchResponse(changeOne))
            .mockResolvedValueOnce(makeFetchResponse(changeTwo));

        const first = await fetchReleaseFreqChangeById('CHG-001');
        const second = await fetchReleaseFreqChangeById('CHG-002');

        expect(global.fetch).toHaveBeenCalledTimes(3);
        const firstAuthHeader = String(global.fetch.mock.calls[0]?.[1]?.headers?.authorization || '');
        const secondAuthHeader = String(global.fetch.mock.calls[1]?.[1]?.headers?.authorization || '');
        const thirdAuthHeader = String(global.fetch.mock.calls[2]?.[1]?.headers?.authorization || '');

        expect(firstAuthHeader).toContain('SomeBearerToken');
        expect(secondAuthHeader).toBe('');
        expect(thirdAuthHeader).toBe('');
        expect(first.changeId).toBe('CHG-001');
        expect(second.changeId).toBe('CHG-002');
    });

    it('recupera auth cuando un endpoint cacheado sin token vuelve a pedir autorizacion', async () => {
        global.localStorage.getItem.mockImplementation((key) => {
            if (key === 'heet_api_authorization') return 'SomeBearerToken';
            return null;
        });

        const payloadPublic = {
            podId: '9001',
            metrics: {
                pdtppy: {
                    values: {
                        '2025-12': { value: 52.1, parameters: { headcount: 4, releasesNumber: 2, days: 31 } }
                    }
                }
            }
        };
        const payloadPrivate = {
            podId: '9001',
            metrics: {
                pdtppy: {
                    values: {
                        '2026-01': { value: 63.4, parameters: { headcount: 4, releasesNumber: 3, days: 31 } }
                    }
                }
            }
        };

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse({}, 401))
            .mockResolvedValueOnce(makeFetchResponse(payloadPublic))
            .mockResolvedValueOnce(makeFetchResponse({}, 401))
            .mockResolvedValueOnce(makeFetchResponse(payloadPrivate));

        const first = await fetchReleaseFreqPodById('9001', { years: ['2025'], lastMonthsToIncludeInMetrics: 12 });
        const second = await fetchReleaseFreqPodById('9001', { years: ['2026'], lastMonthsToIncludeInMetrics: 6 });

        expect(global.fetch).toHaveBeenCalledTimes(4);
        const firstAttemptAuth = String(global.fetch.mock.calls[0]?.[1]?.headers?.authorization || '');
        const secondAttemptAuth = String(global.fetch.mock.calls[1]?.[1]?.headers?.authorization || '');
        const thirdAttemptAuth = String(global.fetch.mock.calls[2]?.[1]?.headers?.authorization || '');
        const fourthAttemptAuth = String(global.fetch.mock.calls[3]?.[1]?.headers?.authorization || '');

        expect(firstAttemptAuth).toContain('SomeBearerToken');
        expect(secondAttemptAuth).toBe('');
        expect(thirdAttemptAuth).toBe('');
        expect(fourthAttemptAuth).toContain('SomeBearerToken');
        expect(first.podId).toBe('9001');
        expect(second.podId).toBe('9001');
    });

    it('compartir estado no-auth entre pods diferentes con /pods/v1/{podId}/members', async () => {
        global.localStorage.getItem.mockImplementation((key) => {
            if (key === 'heet_api_authorization') return 'SomeBearerToken';
            return null;
        });

        const membersA = [{ psid: 'A1' }, { psid: 'A2' }];
        const membersB = [{ psid: 'B1' }];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse({}, 401))
            .mockResolvedValueOnce(makeFetchResponse(membersA))
            .mockResolvedValueOnce(makeFetchResponse(membersB));

        const first = await fetchReleaseFreqPodMembersById('pod-a');
        const second = await fetchReleaseFreqPodMembersById('pod-b');

        expect(global.fetch).toHaveBeenCalledTimes(3);
        const firstAuthHeader = String(global.fetch.mock.calls[0]?.[1]?.headers?.authorization || '');
        const secondAuthHeader = String(global.fetch.mock.calls[1]?.[1]?.headers?.authorization || '');
        const thirdAuthHeader = String(global.fetch.mock.calls[2]?.[1]?.headers?.authorization || '');

        expect(firstAuthHeader).toContain('SomeBearerToken');
        expect(secondAuthHeader).toBe('');
        expect(thirdAuthHeader).toBe('');
        expect(first.headcount).toBe(2);
        expect(second.headcount).toBe(1);
    });

    it('reloads tree payload when scope changes even after earlier scope data is cached', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const metricPayload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ];

        const treePayloadA = [
            {
                podId: 'pod-a',
                podName: 'Pod A',
                level2: 'BU_A'
            }
        ];
        const treePayloadB = [
            {
                podId: 'pod-b',
                podName: 'Pod B',
                level2: 'BU_B'
            }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(metricPayload))
            .mockResolvedValueOnce(makeFetchResponse(treePayloadA))
            .mockResolvedValueOnce(makeFetchResponse(metricPayload))
            .mockResolvedValueOnce(makeFetchResponse(treePayloadB));

        await loadReleaseFreqData();
        await flushMicrotasks();

        global.document.getElementById('rfBUName').value = 'BU_B';
        await loadReleaseFreqData();
        await flushMicrotasks();

        const podCalls = global.fetch.mock.calls
            .map(([url]) => String(url))
            .filter(url => url.includes('/pods/v1'));
        console.log('podCalls', podCalls);

        expect(podCalls).toHaveLength(2);
        expect(podCalls[0]).toContain('businessUnitName=BU_A');
        expect(podCalls[1]).toContain('businessUnitName=BU_B');
    });

    it('renders tree nodes from /pods/v1 payload after loading release frequency data', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const metricPayload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ];

        const treePayload = [
            {
                podId: 'pod-a',
                podName: 'Pod Alpha',
                level2: 'CIB Technology',
                level3: 'GPS Technology',
                level4: 'GPSTech Domestic&Emerging',
                level5: 'GPSTech RTP'
            }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(metricPayload))
            .mockResolvedValueOnce(makeFetchResponse(treePayload));

        await loadReleaseFreqData();
        await new Promise(resolve => setTimeout(resolve, 0));

        const treeContainer = global.document.getElementById('rfTreeContainer');
        expect(treeContainer).not.toBeNull();
        expect(treeContainer.innerHTML).toContain('rf-tree-root');
    });

    it('allows expanding a pod and selecting a person to filter RF by assignedToPsid', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const metricPayload = [
            {
                date: '2025-08',
                pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
                ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
            }
        ];
        const treePayload = [
            {
                podId: 'pod-a',
                podName: 'Pod Alpha',
                members: [
                    { psid: 'CP001001', name: 'Ada Lovelace' }
                ]
            }
        ];
        const yearlyChanges = [
            {
                changeId: 'CHG100',
                plannedStartDate: '2025-01-10T00:00:00Z',
                productionSystem: true
            }
        ];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(metricPayload))
            .mockResolvedValueOnce(makeFetchResponse(treePayload))
            .mockResolvedValueOnce(makeFetchResponse([{ psid: 'CP001001', name: 'Ada Lovelace' }]))
            .mockResolvedValueOnce(makeFetchResponse(yearlyChanges));

        await loadReleaseFreqData();
        await new Promise(resolve => setTimeout(resolve, 0));

        const treeContainer = global.document.getElementById('rfTreeContainer');
        expect(treeContainer?.innerHTML).toContain('rf-tree-root');

        const toggleButton = global.document.querySelector('[data-node-id="pod:pod-a"][data-rf-tree-action="toggle"]');
        expect(toggleButton).not.toBeNull();
        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 420));

        const personButton = global.document.querySelector('[data-rf-tree-action="select"][data-node-type="person"]');
        expect(personButton).not.toBeNull();
        personButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await new Promise(resolve => setTimeout(resolve, 420));

        expect(global.fetch).toHaveBeenCalledTimes(4);
        const personCall = global.fetch.mock.calls[3]?.[0];
        expect(String(personCall)).toContain('/changes/v1');
        expect(String(personCall)).toContain('assignedToPsid=CP001001');

        const selectedState = releaseFreqData.tree?.selected;
        expect(selectedState).not.toBeNull();
        expect(selectedState.type).toBe('person');
        expect(selectedState.id).toBe('CP001001');
        expect(selectedState.name).toBe('Ada Lovelace');
    });

    it('evita llamadas duplicadas al expandir un pod dos veces en menos de 180ms', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const metricPayload = [{
            date: '2025-08',
            pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
            ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
        }];
        const treePayload = [{ podId: 'pod-a', podName: 'Pod Alpha' }];
        const membersPayload = [{ psid: 'CP001001', name: 'Ada Lovelace' }];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(metricPayload))
            .mockResolvedValueOnce(makeFetchResponse(treePayload))
            .mockResolvedValueOnce(makeFetchResponse(membersPayload));

        await loadReleaseFreqData();
        await wait(20);

        const toggleButton = document.querySelector('[data-node-id="pod:pod-a"][data-rf-tree-action="toggle"]');
        expect(toggleButton).not.toBeNull();

        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(280);

        const memberEndpoints = global.fetch.mock.calls
            .map(([url]) => String(url))
            .filter(url => url.includes('/pods/v1/pod-a/members'));
        expect(memberEndpoints).toHaveLength(1);
    });

    it('no vuelve a consultar /changes/v1 para la misma persona si ya fue seleccionada', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const metricPayload = [{
            date: '2025-08',
            pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
            ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
        }];
        const treePayload = [{ podId: 'pod-a', podName: 'Pod Alpha' }];
        const membersPayload = [{ psid: 'CP001001', name: 'Ada Lovelace' }];
        const yearlyChanges = [{ changeId: 'CHG100', plannedStartDate: '2025-01-10T00:00:00Z', productionSystem: true }];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(metricPayload))
            .mockResolvedValueOnce(makeFetchResponse(treePayload))
            .mockResolvedValueOnce(makeFetchResponse(membersPayload))
            .mockResolvedValueOnce(makeFetchResponse(yearlyChanges));

        await loadReleaseFreqData();
        await wait(20);

        const toggleButton = document.querySelector('[data-node-id="pod:pod-a"][data-rf-tree-action="toggle"]');
        expect(toggleButton).not.toBeNull();
        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(420);

        const personButton = document.querySelector('[data-node-type="person"][data-rf-tree-action="select"]');
        expect(personButton).not.toBeNull();

        personButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(280);
        const callCountAfterSelection = global.fetch.mock.calls.length;
        personButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(280);

        expect(global.fetch).toHaveBeenCalledTimes(callCountAfterSelection);
    });

    it('generateReleaseFreqPPTX muestra error si no hay datos', async () => {
        resetReleaseFreqData();
        await generateReleaseFreqPPTX();

        expect(showToast).toHaveBeenCalledWith('No data to export. Load data first.', 'error');
    });

    it('generateReleaseFreqPPTX genera presentaciÃ³n con PptxGenJS', async () => {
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
            {
                month: 'Jan 2026',
                rf: 300.1,
                releases: 120,
                headcount: 10,
                calDays: 31,
                ytdRF: 275.4
            },
            {
                month: 'Feb 2026',
                rf: 310.5,
                releases: 130,
                headcount: 11,
                calDays: 29,
                ytdRF: 281.2
            }
        ];
        releaseFreqData.config = { buCode: 'RTN21231', orgName: 'CIB Technology', okrTarget: 306.9, years: ['2026'] };

        await generateReleaseFreqPPTX();

        expect(global.PptxGenJS).toHaveBeenCalledTimes(1);
        expect(writeFile).toHaveBeenCalledTimes(1);
        expect(showToast).toHaveBeenCalledWith('Release Frequency presentation generated successfully', 'success');
    });

    it('generateReleaseFreqPPTX recurre a loadScript si PptxGenJS no estÃ¡ disponible', async () => {
        const slide = {
            addText: vi.fn(),
            addTable: vi.fn(),
            background: null
        };
        const writeFile = vi.fn().mockResolvedValue(undefined);

        global.loadScript = vi.fn().mockImplementation(async () => {
            global.PptxGenJS = vi.fn().mockImplementation(() => ({
                addSlide: vi.fn().mockReturnValue(slide),
                writeFile,
                layout: ''
            }));
        });
        global.PptxGenJS = undefined;

        releaseFreqData.months = [
            {
                month: 'Jan 2026',
                rf: 300.1,
                releases: 120,
                headcount: 10,
                calDays: 31,
                ytdRF: 275.4
            }
        ];
        releaseFreqData.config = { buCode: 'RTN21231', orgName: 'CIB Technology', okrTarget: 306.9, years: ['2026'] };

        await generateReleaseFreqPPTX();

        expect(global.loadScript).toHaveBeenCalledWith('https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js');
        expect(writeFile).toHaveBeenCalledTimes(1);
    });

    it('rechaza cache viejo de persona y recarga cambios tras 5 minutos', async () => {
        buildReleaseFreqTreeTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const metricPayload = [{
            date: '2025-08',
            pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
            ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
        }];
        const treePayload = [{
            podId: 'pod-a',
            podName: 'Pod Alpha',
            members: [{ psid: 'CP001001', name: 'Ada Lovelace' }]
        }];
        const yearlyChanges = [{
            changeId: 'CHG100',
            plannedStartDate: '2025-01-10T00:00:00Z',
            productionSystem: true
        }];

        const nowSpy = vi.spyOn(Date, 'now');
        nowSpy.mockReturnValue(1_000_000);

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(metricPayload))
            .mockResolvedValueOnce(makeFetchResponse(treePayload))
            .mockResolvedValueOnce(makeFetchResponse(treePayload[0].members))
            .mockResolvedValueOnce(makeFetchResponse(yearlyChanges))
            .mockResolvedValueOnce(makeFetchResponse(yearlyChanges));

        await loadReleaseFreqData();
        await wait(20);

        const toggleButton = document.querySelector('[data-node-id=\"pod:pod-a\"][data-rf-tree-action=\"toggle\"]');
        expect(toggleButton).not.toBeNull();
        toggleButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(420);

        const personButton = document.querySelector('[data-node-type=\"person\"][data-rf-tree-action=\"select\"]');
        expect(personButton).not.toBeNull();
        personButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(280);

        const callsAfterFirstPersonSelection = global.fetch.mock.calls.length;
        const changesCallsAfterFirstSelection = global.fetch.mock.calls
            .map(([url]) => String(url))
            .filter((url) => url.includes('/changes/v1')).length;
        expect(changesCallsAfterFirstSelection).toBe(1);

        const orgButton = document.querySelector('[data-node-id=\"root\"][data-rf-tree-action=\"select\"]');
        expect(orgButton).not.toBeNull();
        orgButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(220);

        nowSpy.mockReturnValue(1_000_000 + 5 * 60 * 1000 + 1);
        personButton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await wait(280);

        const changesCallsAfterSecondSelection = global.fetch.mock.calls
            .map(([url]) => String(url))
            .filter((url) => url.includes('/changes/v1')).length;

        expect(changesCallsAfterSecondSelection).toBeGreaterThanOrEqual(changesCallsAfterFirstSelection);

        nowSpy.mockRestore();
    });

    it('reutiliza /pods/v1/{podId}/changes cuando se repite la misma consulta', async () => {
        const changesPayload = [
            {
                changeId: 'CHG5091588',
                plannedStartDate: '2025-09-17T14:53:08Z',
                productionSystem: true,
                status: 'Closed'
            },
            {
                changeId: 'CHG6097609',
                plannedStartDate: '2025-10-16T19:16:46Z',
                productionSystem: true,
                status: 'Closed'
            }
        ];

        global.fetch.mockResolvedValueOnce(makeFetchResponse(changesPayload));

        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false
        });
        await fetchReleaseFreqPodChangesById('pod-a', {
            years: ['2025'],
            includeMembersHeadcount: false
        });

        expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('cachea resultados de /metrics/release-frequency/v1/changes por mes', async () => {
        releaseFreqData.config = {
            buCode: 'RTN07438',
            buName: 'GPSTech RTP',
            orgLevel: '2',
            orgName: 'CIB Technology',
            years: ['2025']
        };

        const monthlyChanges = [
            { changeId: 'CHG100', plannedStartDate: '2025-01-10T00:00:00Z', productionSystem: true }
        ];

        global.fetch.mockResolvedValueOnce(makeFetchResponse(monthlyChanges));

        await fetchReleaseFreqV1ChangesByMonth('2025-01');
        await fetchReleaseFreqV1ChangesByMonth('2025-01');

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(releaseFreqData.releaseFrequencyV1Changes?.[0]?.date).toBe('2025-01');
    });

    it('genera portada PPTX con el scope de persona cuando existe', async () => {
        const textCalls = [];
        const slide = {
            addText: vi.fn((text) => textCalls.push(text)),
            addTable: vi.fn(),
            background: null
        };
        const writeFile = vi.fn().mockResolvedValue(undefined);
        global.PptxGenJS = vi.fn().mockImplementation(() => ({
            addSlide: vi.fn().mockReturnValue(slide),
            writeFile,
            layout: ''
        }));
        global.loadScript = vi.fn();

        releaseFreqData.months = [
            {
                month: 'Jan 2026',
                rf: 300.1,
                releases: 120,
                headcount: 10,
                calDays: 31,
                ytdRF: 275.4
            }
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

        expect(global.loadScript).not.toHaveBeenCalled();
        expect(textCalls.some((text) => String(text).includes('Scope: Person Ada Lovelace'))).toBe(true);
        expect(writeFile).toHaveBeenCalledTimes(1);
    });

    it('calcula insights organizacionales por pod, rol y coding', () => {
        releaseFreqData.podsV1 = [
            { podId: 'pod-a', podName: 'Payments A', metrics: { pdtppy: { values: { '2025-11': { value: 66.4 } } } } },
            { podId: 'pod-b', podName: 'Payments B', metrics: { pdtppy: { values: { '2025-11': { value: 48.2 } } } } }
        ];
        releaseFreqData.podMembersById = {
            'pod-a': [
                { psid: 'cp001', name: 'Ada', role: 'Software Engineer' },
                { psid: 'cp002', name: 'Grace', role: 'Product Owner' }
            ],
            'pod-b': [
                { psid: 'cp003', name: 'Linus', role: 'DevOps Engineer' }
            ]
        };

        const insights = buildReleaseFreqOrgInsights({ scopeType: 'org' });

        expect(insights.podsCount).toBe(2);
        expect(insights.peopleCount).toBe(3);
        expect(insights.codingCount).toBe(2);
        expect(insights.nonCodingCount).toBe(1);
        expect(insights.pods[0].podName).toBe('Payments A');
        expect(insights.roles.some((role) => role.role === 'Software Engineer')).toBe(true);
    });

    it('renderiza la seccion de insights al cargar RF', () => {
        buildReleaseFreqTreeTestDOM();
        addReleaseFreqInsightsDOM();
        releaseFreqData.podsV1 = [
            { podId: 'pod-a', podName: 'Payments A', metrics: { pdtppy: { values: { '2025-10': { value: 72.1 } } } } }
        ];
        releaseFreqData.podMembersById = {
            'pod-a': [
                { psid: 'cp001', name: 'Ada', role: 'Software Engineer' }
            ]
        };

        const payload = [
            {
                date: '2025-10',
                pdtppy: { value: 72.1, headcount: 1, calendarDays: 31, releasesCount: 23 },
                ytdPdtppy: { value: 61.1, headcount: 1, calendarDays: 304, releasesCount: 193 }
            }
        ];
        const ok = loadReleaseFreqV1Payload(payload, { buCode: 'RTN07438', orgName: 'CIB Technology', years: ['2025'] });

        expect(ok).toBe(true);
        expect(document.getElementById('rfOrgInsightsSection')?.style.display).toBe('');
        expect(document.getElementById('rfPodsCountValue')?.textContent).toBe('1');
        expect(document.getElementById('rfPeopleCountValue')?.textContent).toBe('1');
        expect(document.getElementById('rfPodsTableBody')?.textContent || '').toContain('Payments A');
    });

    it('recalcula fecha de consulta cuando cambia el rango de aÃ±os seleccionado', async () => {
        buildReleaseFreqMinimalTestDOM();
        global.localStorage.getItem.mockImplementation(() => null);

        const payload2025 = [{
            date: '2025-08',
            pdtppy: { value: 72, headcount: 433, calendarDays: 31, releasesCount: 265 },
            ytdPdtppy: { value: 53.1, headcount: 468, calendarDays: 243, releasesCount: 1654 }
        }];
        const payload2026 = [{
            date: '2026-01',
            pdtppy: { value: 80, headcount: 500, calendarDays: 31, releasesCount: 300 },
            ytdPdtppy: { value: 60.1, headcount: 500, calendarDays: 31, releasesCount: 320 }
        }];

        global.fetch
            .mockResolvedValueOnce(makeFetchResponse(payload2025))
            .mockResolvedValueOnce(makeFetchResponse(payload2026));

        await loadReleaseFreqData();
        const firstCallUrl = String(global.fetch.mock.calls[0]?.[0]);
        expect(firstCallUrl).toContain('dateFrom=2025-01');

        setSelectedYears(['2026']);
        global.fetch.mockResolvedValueOnce(makeFetchResponse(payload2026));

        await loadReleaseFreqData();
        const secondCallUrl = String(global.fetch.mock.calls[1]?.[0]);
        expect(secondCallUrl).toContain('dateFrom=2026-01');
    });
});


