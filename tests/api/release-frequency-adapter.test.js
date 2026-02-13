import { describe, it, expect } from 'vitest';
import {
    computeReleaseFrequency,
    extractReleaseFrequencyRows,
    isProductionChange,
    normalizePodsV1MetricsPayload,
    normalizePodsV1Payload,
    normalizeReleaseFrequencyV1ChangesBuckets,
    normalizeReleaseFrequencyV1Payload,
    normalizeReleaseFrequencyRows,
    normalizeMetricsPayloadToMonthlyRows,
    normalizeSscMetricsPayloadToMonthlyRows
} from '../../js/api/release-frequency-adapter.js';

describe('Release Frequency Adapter', () => {
    it('normalizes rows and sorts by year/month ascending', () => {
        const payload = [
            { month: 'Feb 2026', releaseFrequency: 316, releases: 16879, headcount: 16244, calendarDays: 12, ytdReleaseFrequency: 310.6 },
            { month: 'Jan 2026', releaseFrequency: 307, releases: 42874, headcount: 16415, calendarDays: 31, ytdReleaseFrequency: 307.5 }
        ];

        const rows = normalizeReleaseFrequencyRows(payload);

        expect(rows).toHaveLength(2);
        expect(rows[0].month).toBe('Jan 2026');
        expect(rows[1].month).toBe('Feb 2026');
        expect(rows[1].change).toBe(9);
    });

    it('computes monthly RF when API does not provide rf field', () => {
        const payload = {
            data: [
                { year: 2025, month: 1, releases: 34677, headcount: 15908, calDays: 31 }
            ]
        };

        const rows = normalizeReleaseFrequencyRows(payload);

        expect(rows).toHaveLength(1);
        expect(rows[0].month).toBe('Jan 2025');
        expect(rows[0].rf).toBeCloseTo(256.7, 1);
    });

    it('computes YTD RF from running releases/headcount when ytd fields are absent', () => {
        const payload = {
            items: [
                { year: 2025, monthNumber: 1, release_count: 1000, avg_headcount: 100, calendar_days: 31 },
                { year: 2025, monthNumber: 2, release_count: 1200, avg_headcount: 110, calendar_days: 28 }
            ]
        };

        const rows = normalizeReleaseFrequencyRows(payload);

        expect(rows).toHaveLength(2);
        expect(rows[0].ytdRF).not.toBeNull();
        expect(rows[1].ytdRF).not.toBeNull();
        expect(rows[1].ytdReleases).toBe(2200);
        expect(rows[1].ytdDays).toBe(59);
    });

    it('aggregates raw /changes/v1 payload by month and counts only production releases', () => {
        const payload = [
            {
                changeId: 'CHG1',
                plannedStartDate: '2026-01-02T14:30:00Z',
                productionSystem: true
            },
            {
                changeId: 'CHG2',
                plannedStartDate: '2026-01-20T10:00:00Z',
                productionSystem: false
            },
            {
                changeId: 'CHG3',
                plannedStartDate: '2026-02-01T02:15:00Z',
                productionSystem: true
            }
        ];

        const rows = normalizeReleaseFrequencyRows(payload);

        expect(rows).toHaveLength(2);
        expect(rows[0].month).toBe('Jan 2026');
        expect(rows[0].releases).toBe(1);
        expect(rows[0].releasesTotal).toBe(2);
        expect(rows[1].month).toBe('Feb 2026');
        expect(rows[1].releases).toBe(1);
        expect(rows[1].ytdReleases).toBe(2);
        expect(rows[1].change).toBe(0);
    });

    it('extracts rows from common wrapper keys', () => {
        expect(extractReleaseFrequencyRows({ rows: [1, 2] })).toEqual([1, 2]);
        expect(extractReleaseFrequencyRows({ data: [1, 2] })).toEqual([1, 2]);
        expect(extractReleaseFrequencyRows({ items: [1, 2] })).toEqual([1, 2]);
    });

    it('converts /changes/v1/metrics date map into monthly rows', () => {
        const payload = {
            uniqueChangeOwnersPercentageByPlannedEndDate: {
                perDay: {
                    '2024-02-01': 1,
                    '2024-02-02': 0.86
                }
            },
            changesByPlannedEndDate: {
                '2024-02-01': 1,
                '2024-02-02': 2,
                '2024-03-01': 3
            },
            changesByPlannedStartDate: {
                Future: 171,
                Past: 9760
            }
        };

        const rows = normalizeMetricsPayloadToMonthlyRows(payload, ['2024']);

        expect(rows).toHaveLength(2);
        expect(rows[0].month).toBe('Feb 2024');
        expect(rows[0].releases).toBe(3);
        expect(rows[1].month).toBe('Mar 2024');
        expect(rows[1].releases).toBe(3);
        expect(rows[1].change).toBe(0);
    });

    it('returns empty when metrics payload has no daily date map', () => {
        const rows = normalizeMetricsPayloadToMonthlyRows({
            changesByStatus: { Closed: 10, Canceled: 3 }
        });
        expect(rows).toEqual([]);
    });

    it('converts /changes/v1/metrics/ssc months payload into monthly rows', () => {
        const payload = {
            months: [
                { month: '2025-12', totalChanges: 103, sscChanges: 11, devOpsChanges: 5 },
                { month: '2026-01', totalChanges: 196, sscChanges: 21, devOpsChanges: 11 },
                { month: '2026-02', totalChanges: 53, sscChanges: 7, devOpsChanges: 0 }
            ]
        };

        const rows = normalizeSscMetricsPayloadToMonthlyRows(payload, ['2025', '2026']);

        expect(rows).toHaveLength(3);
        expect(rows[0].month).toBe('Dec 2025');
        expect(rows[0].releases).toBe(11);
        expect(rows[0].ytdReleases).toBe(11);
        expect(rows[1].month).toBe('Jan 2026');
        expect(rows[1].ytdReleases).toBe(21); // YTD resets by year
        expect(rows[1].change).toBeNull();
        expect(rows[2].month).toBe('Feb 2026');
        expect(rows[2].change).toBe(-14);
    });

    it('maps configurable metric key for /changes/v1/metrics/ssc payload', () => {
        const payload = {
            months: [
                { month: '2026-01', totalChanges: 100, devOpsChanges: 9, sscChanges: 20 },
                { month: '2026-02', totalChanges: 80, devOpsChanges: 4, sscChanges: 11 }
            ]
        };

        const rows = normalizeSscMetricsPayloadToMonthlyRows(payload, ['2026'], 'devOpsChanges');

        expect(rows).toHaveLength(2);
        expect(rows[0].releases).toBe(9);
        expect(rows[1].releases).toBe(4);
        expect(rows[1].change).toBe(-5);
    });

    it('converts /metrics/release-frequency/v1 payload into dashboard rows', () => {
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

        const rows = normalizeReleaseFrequencyV1Payload(payload, ['2025']);

        expect(rows).toHaveLength(2);
        expect(rows[0].month).toBe('Aug 2025');
        expect(rows[0].rf).toBe(72);
        expect(rows[0].releases).toBe(265);
        expect(rows[0].headcount).toBe(433);
        expect(rows[0].ytdRF).toBe(53.1);
        expect(rows[1].month).toBe('Sep 2025');
        expect(rows[1].change).toBe(4);
    });

    it('converts /metrics/release-frequency/v1/changes buckets into monthly rows', () => {
        const buckets = [
            {
                date: '2025-08',
                changes: [
                    { changeId: 'A', productionSystem: true },
                    { changeId: 'B', productionSystem: false },
                    { changeId: 'C', productionSystem: 'Production' }
                ]
            },
            {
                date: '2025-09',
                changes: [
                    { changeId: 'D', productionSystem: true },
                    { changeId: 'E', productionSystem: true }
                ]
            }
        ];

        const rows = normalizeReleaseFrequencyV1ChangesBuckets(buckets, ['2025']);

        expect(rows).toHaveLength(2);
        expect(rows[0].month).toBe('Aug 2025');
        expect(rows[0].releases).toBe(2);
        expect(rows[0].releasesTotal).toBe(3);
        expect(rows[1].month).toBe('Sep 2025');
        expect(rows[1].releases).toBe(2);
        expect(rows[1].ytdReleases).toBe(4);
        expect(rows[1].change).toBe(0);
    });

    it('converts /pods/v1 payload by aggregating pdtppy values across pods', () => {
        const payload = [
            {
                name: 'Pod A',
                metrics: {
                    pdtppy: {
                        values: {
                            '2025-08': { value: 29.44, parameters: { headcount: 4, releasesNumber: 1, days: 31 } },
                            '2025-09': { value: 121.67, parameters: { headcount: 4, releasesNumber: 4, days: 30 } }
                        }
                    }
                }
            },
            {
                name: 'Pod B',
                metrics: {
                    pdtppy: {
                        values: {
                            '2025-08': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } },
                            '2025-09': { value: 60.83, parameters: { headcount: 4, releasesNumber: 2, days: 30 } }
                        }
                    }
                }
            }
        ];

        const rows = normalizePodsV1Payload(payload, ['2025']);

        expect(rows).toHaveLength(2);
        expect(rows[0].month).toBe('Aug 2025');
        expect(rows[0].releases).toBe(3);
        expect(rows[0].headcount).toBe(8);
        expect(rows[0].calDays).toBe(31);
        expect(rows[0].rf).toBeCloseTo(44.2, 1);
        expect(rows[1].month).toBe('Sep 2025');
        expect(rows[1].releases).toBe(6);
        expect(rows[1].headcount).toBe(8);
        expect(rows[1].rf).toBeCloseTo(91.3, 1);
        expect(rows[1].ytdReleases).toBe(9);
    });

    it('converts /pods/v1/metrics payload from metrics.pdtppy.values', () => {
        const payload = {
            podsNumber: 48,
            metrics: {
                pdtppy: {
                    okr: 92,
                    values: {
                        '2025-08': { value: 29.44, parameters: { headcount: 4, releasesNumber: 1, days: 31 } },
                        '2025-09': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 30 } }
                    }
                }
            }
        };

        const rows = normalizePodsV1MetricsPayload(payload, ['2025']);

        expect(rows).toHaveLength(2);
        expect(rows[0].month).toBe('Aug 2025');
        expect(rows[0].rf).toBe(29.4);
        expect(rows[0].releases).toBe(1);
        expect(rows[0].headcount).toBe(4);
        expect(rows[0].calDays).toBe(31);
        expect(rows[1].month).toBe('Sep 2025');
        expect(rows[1].rf).toBe(58.9);
        expect(rows[1].releases).toBe(2);
        expect(rows[1].ytdReleases).toBe(3);
        expect(rows[1].change).toBe(29.5);
    });

    it('converts /pods/v1/{podId} payload with metadata and metrics map', () => {
        const payload = {
            name: 'US - Low Value Payments (ACH)',
            podId: '7972',
            metrics: {
                pdtppy: {
                    okr: 92,
                    values: {
                        '2025-11': { value: 152.08, parameters: { headcount: 4, releasesNumber: 5, days: 30 } },
                        '2025-12': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } },
                        '2026-01': { value: 58.87, parameters: { headcount: 4, releasesNumber: 2, days: 31 } },
                        '2026-02': { value: 70.19, parameters: { headcount: 4, releasesNumber: 1, days: 13 } }
                    }
                },
                lttd: { okr: null, values: {} }
            },
            members: [{ psid: 43383231 }]
        };

        const rows = normalizePodsV1MetricsPayload(payload, ['2025', '2026']);

        expect(rows).toHaveLength(4);
        expect(rows[0].month).toBe('Nov 2025');
        expect(rows[0].rf).toBe(152.1);
        expect(rows[0].releases).toBe(5);
        expect(rows[1].month).toBe('Dec 2025');
        expect(rows[1].change).toBeCloseTo(-93.2, 1);
        expect(rows[2].month).toBe('Jan 2026');
        expect(rows[2].ytdReleases).toBe(2); // reset YTD by year
        expect(rows[3].month).toBe('Feb 2026');
        expect(rows[3].calDays).toBe(13);
    });

    it('converts /pods/v1/{podId}/changes payload into monthly production release counts', () => {
        const payload = [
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
            },
            {
                changeId: 'CHG6097610',
                plannedStartDate: '2025-10-17T10:00:00Z',
                productionSystem: false,
                status: 'Closed'
            }
        ];

        const rows = normalizeReleaseFrequencyRows(payload);

        expect(rows).toHaveLength(2);
        expect(rows[0].month).toBe('Sep 2025');
        expect(rows[0].releases).toBe(1);
        expect(rows[0].releasesTotal).toBe(1);
        expect(rows[1].month).toBe('Oct 2025');
        expect(rows[1].releases).toBe(1);
        expect(rows[1].releasesTotal).toBe(2);
        expect(rows[1].ytdReleases).toBe(2);
    });

    it('ignores rows that do not contain parseable month/year', () => {
        const rows = normalizeReleaseFrequencyRows([{ value: 123 }, { another: 'row' }]);
        expect(rows).toEqual([]);
    });

    it('computes RF with the official formula and handles invalid data', () => {
        expect(computeReleaseFrequency(34677, 15908, 31)).toBeCloseTo(256.7, 1);
        expect(computeReleaseFrequency(34677, 0, 31)).toBeNull();
        expect(computeReleaseFrequency(null, 15908, 31)).toBeNull();
    });

    it('detects productionSystem values consistently', () => {
        expect(isProductionChange(true)).toBe(true);
        expect(isProductionChange('true')).toBe(true);
        expect(isProductionChange('Production')).toBe(true);
        expect(isProductionChange('prod')).toBe(true);
        expect(isProductionChange(false)).toBe(false);
        expect(isProductionChange('non-prod')).toBe(false);
    });
});
