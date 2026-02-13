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
import { showToast } from '../../js/ui/toast.js';
import {
    loadReleaseFreqData,
    __resetReleaseFreqInternalCaches,
    loadReleaseFreqV1Payload,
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
