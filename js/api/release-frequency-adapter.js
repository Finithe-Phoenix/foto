/**
 * Release Frequency adapter helpers.
 * These helpers normalize payloads from different APIs into the dashboard row shape.
 */

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getFirstDefined(obj, keys) {
    for (const key of keys) {
        if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
            return obj[key];
        }
    }
    return null;
}

function toNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
}

function toRoundedMetric(value) {
    if (!Number.isFinite(value)) return null;
    return Number(value.toFixed(1));
}

function isDateKey(key) {
    return /^\d{4}-\d{2}-\d{2}$/.test(key);
}

export function isProductionChange(value) {
    if (value === true) return true;
    if (typeof value === 'string') {
        const normalized = value.trim().toLowerCase();
        return normalized === 'true' || normalized === 'production' || normalized === 'prod';
    }
    return false;
}

function parseMonthYear(rawRow) {
    const rawYear = getFirstDefined(rawRow, ['year', 'calendarYear', 'calendar_year']);
    const rawMonthIdx = getFirstDefined(rawRow, ['monthIdx', 'monthIndex', 'month_index']);
    const rawMonthNum = getFirstDefined(rawRow, ['monthNumber', 'month_number', 'monthNo', 'month_no']);
    const rawMonth = getFirstDefined(rawRow, ['month', 'monthLabel', 'month_label', 'period', 'label']);

    let year = toNumber(rawYear);
    year = Number.isInteger(year) ? year : null;
    let monthIdx = toNumber(rawMonthIdx);
    monthIdx = Number.isInteger(monthIdx) ? monthIdx : null;

    const monthNum = toNumber(rawMonthNum);
    if (monthIdx === null && Number.isInteger(monthNum)) {
        monthIdx = monthNum >= 1 && monthNum <= 12 ? monthNum - 1 : monthNum;
    }

    if (monthIdx !== null && (monthIdx < 0 || monthIdx > 11)) {
        monthIdx = null;
    }

    if (typeof rawMonth === 'string') {
        const monthText = rawMonth.trim();
        const shortMonth = MONTH_LABELS.findIndex((label) => monthText.startsWith(label));
        if (shortMonth >= 0) {
            monthIdx = monthIdx ?? shortMonth;
            const yearMatch = monthText.match(/(19|20)\d{2}/);
            if (year === null && yearMatch) {
                year = Number(yearMatch[0]);
            }
        }

        const isoMatch = monthText.match(/^(\d{4})-(\d{1,2})$/);
        if (isoMatch) {
            year = year ?? Number(isoMatch[1]);
            monthIdx = monthIdx ?? (Number(isoMatch[2]) - 1);
        }

        const slashMatch = monthText.match(/^(\d{1,2})\/(\d{4})$/);
        if (slashMatch) {
            monthIdx = monthIdx ?? (Number(slashMatch[1]) - 1);
            year = year ?? Number(slashMatch[2]);
        }
    } else if (Number.isInteger(toNumber(rawMonth))) {
        const monthNumeric = Number(rawMonth);
        if (monthIdx === null) {
            monthIdx = monthNumeric >= 1 && monthNumeric <= 12 ? monthNumeric - 1 : monthNumeric;
            if (monthIdx < 0 || monthIdx > 11) monthIdx = null;
        }
    }

    if (year === null && monthIdx !== null) {
        const inferredYear = getFirstDefined(rawRow, ['fiscalYear', 'fiscal_year']);
        const numericYear = toNumber(inferredYear);
        if (Number.isInteger(numericYear)) {
            year = numericYear;
        }
    }

    return { year, monthIdx };
}

export function computeReleaseFrequency(releases, headcount, calendarDays) {
    const r = toNumber(releases);
    const h = toNumber(headcount);
    const d = toNumber(calendarDays);
    if (!Number.isFinite(r) || !Number.isFinite(h) || !Number.isFinite(d) || h <= 0 || d <= 0) {
        return null;
    }
    return toRoundedMetric(10 * (r / h) * (365 / d));
}

function defaultCalendarDays(year, monthIdx) {
    if (!Number.isInteger(year) || !Number.isInteger(monthIdx)) return null;
    return new Date(year, monthIdx + 1, 0).getDate();
}

function populateYtdAndChange(rows) {
    let currentYear = null;
    let runningReleases = 0;
    let runningDays = 0;

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (row.year !== currentYear) {
            currentYear = row.year;
            runningReleases = 0;
            runningDays = 0;
        }

        if (Number.isFinite(row.releases)) runningReleases += row.releases;
        if (Number.isFinite(row.calDays)) runningDays += row.calDays;

        row.ytdReleases = runningReleases;
        row.ytdDays = runningDays;

        const previous = i > 0 && rows[i - 1].year === row.year ? rows[i - 1] : null;
        if (previous && Number.isFinite(row.releases) && Number.isFinite(previous.releases)) {
            row.change = Number((row.releases - previous.releases).toFixed(1));
        } else {
            row.change = null;
        }
    }

    return rows;
}

function normalizeSingleRow(rawRow) {
    const { year, monthIdx } = parseMonthYear(rawRow);
    if (!Number.isInteger(year) || !Number.isInteger(monthIdx)) {
        return null;
    }

    const releases = toNumber(getFirstDefined(rawRow, [
        'releases', 'releaseCount', 'release_count', 'productionReleases', 'production_releases'
    ]));
    const releasesTotal = toNumber(getFirstDefined(rawRow, [
        'releasesTotal', 'releases_total', 'totalReleases', 'total_releases', 'totalChanges', 'total_changes'
    ]));
    const headcount = toNumber(getFirstDefined(rawRow, [
        'headcount', 'avgHeadcount', 'avg_headcount', 'averageHeadcount', 'average_headcount'
    ]));
    const calDays = toNumber(getFirstDefined(rawRow, [
        'calDays', 'calendarDays', 'calendar_days', 'daysInMonth', 'days_in_month'
    ])) ?? defaultCalendarDays(year, monthIdx);

    let rf = toNumber(getFirstDefined(rawRow, [
        'rf', 'releaseFrequency', 'release_frequency', 'monthlyRF', 'releaseFrequencyMonthly'
    ]));
    if (rf === null) {
        rf = computeReleaseFrequency(releases, headcount, calDays);
    } else {
        rf = toRoundedMetric(rf);
    }

    const ytdRF = toNumber(getFirstDefined(rawRow, [
        'ytdRF', 'ytdReleaseFrequency', 'ytd_release_frequency', 'releaseFrequencyYTD', 'release_frequency_ytd'
    ]));
    const ytdReleases = toNumber(getFirstDefined(rawRow, [
        'ytdReleases', 'ytd_releases', 'releasesYTD', 'releases_ytd'
    ]));
    const ytdDays = toNumber(getFirstDefined(rawRow, [
        'ytdDays', 'ytd_days', 'calendarDaysYTD', 'calendar_days_ytd'
    ]));
    const ytdAvgHeadcount = toNumber(getFirstDefined(rawRow, [
        'ytdAvgHeadcount', 'ytd_avg_headcount', 'avgHeadcountYTD', 'avg_headcount_ytd'
    ]));
    const change = toNumber(getFirstDefined(rawRow, [
        'change', 'delta', 'monthOverMonthChange', 'month_over_month_change'
    ]));

    return {
        month: `${MONTH_LABELS[monthIdx]} ${year}`,
        year,
        monthIdx,
        rf,
        releases,
        releasesTotal,
        headcount,
        calDays,
        ytdRF: ytdRF === null ? null : toRoundedMetric(ytdRF),
        ytdReleases,
        ytdDays,
        ytdAvgHeadcount,
        change
    };
}

export function extractReleaseFrequencyRows(payload) {
    if (Array.isArray(payload)) {
        if (payload.every(row => row && Array.isArray(row.changes))) {
            return payload.flatMap(row => row.changes);
        }
        return payload;
    }
    if (!payload || typeof payload !== 'object') return [];

    const knownArrayKeys = ['rows', 'data', 'items', 'results', 'content', 'records'];
    for (const key of knownArrayKeys) {
        if (Array.isArray(payload[key])) {
            return payload[key];
        }
    }

    return [];
}

function isRawChangeRow(row) {
    if (!row || typeof row !== 'object') return false;
    return (
        row.changeId !== undefined ||
        row.productionSystem !== undefined ||
        row.plannedStartDate !== undefined ||
        row.plannedEndDate !== undefined
    );
}

function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function collectDateSeriesCandidates(value, path = [], result = []) {
    if (!isObject(value)) return result;

    const keys = Object.keys(value);
    if (keys.length > 0 && keys.every(isDateKey)) {
        const values = Object.values(value);
        if (values.every(v => Number.isFinite(toNumber(v)))) {
            result.push({
                path: path.join('.'),
                data: value
            });
        }
    }

    for (const [key, child] of Object.entries(value)) {
        if (isObject(child)) {
            collectDateSeriesCandidates(child, [...path, key], result);
        }
    }

    return result;
}

function scoreDateSeriesCandidate(candidate) {
    const path = (candidate.path || '').toLowerCase();
    const values = Object.values(candidate.data).map(v => Number(v));
    const integerRatio = values.length > 0
        ? values.filter(v => Number.isInteger(v)).length / values.length
        : 0;
    const maxValue = values.length > 0 ? Math.max(...values) : 0;

    let score = 0;
    if (path.includes('changesbyplannedenddate')) score += 120;
    if (path.includes('changesbyplannedstartdate')) score += 80;
    if (path.includes('perday')) score += 20;
    if (integerRatio > 0.9) score += 40;
    if (maxValue > 1) score += 20;
    if (values.length >= 20) score += 20;
    if (maxValue <= 1 && integerRatio < 0.8) score -= 80; // likely percentages (not counts)

    return score;
}

function aggregateDateSeriesToMonthlyRows(seriesMap, selectedYears = null) {
    const buckets = new Map();
    const selected = Array.isArray(selectedYears) && selectedYears.length > 0
        ? new Set(selectedYears.map(y => String(y)))
        : null;

    for (const [dateKey, rawValue] of Object.entries(seriesMap)) {
        if (!isDateKey(dateKey)) continue;
        const date = new Date(`${dateKey}T00:00:00Z`);
        if (Number.isNaN(date.getTime())) continue;

        const year = date.getUTCFullYear();
        if (selected && !selected.has(String(year))) continue;

        const monthIdx = date.getUTCMonth();
        const key = `${year}-${monthIdx}`;
        if (!buckets.has(key)) {
            buckets.set(key, {
                month: `${MONTH_LABELS[monthIdx]} ${year}`,
                year,
                monthIdx,
                rf: null,
                releases: 0,
                releasesTotal: 0,
                headcount: null,
                calDays: defaultCalendarDays(year, monthIdx),
                ytdRF: null,
                ytdReleases: null,
                ytdDays: null,
                ytdAvgHeadcount: null,
                change: null
            });
        }

        const value = Number(rawValue);
        const bucket = buckets.get(key);
        bucket.releases += value;
        bucket.releasesTotal += value;
    }

    const rows = [...buckets.values()].sort((a, b) => (a.year - b.year) || (a.monthIdx - b.monthIdx));
    return populateYtdAndChange(rows);
}

export function normalizeMetricsPayloadToMonthlyRows(payload, selectedYears = null) {
    if (!payload || typeof payload !== 'object') return [];

    const candidates = collectDateSeriesCandidates(payload);
    if (candidates.length === 0) return [];

    const bestCandidate = [...candidates]
        .map(candidate => ({ ...candidate, score: scoreDateSeriesCandidate(candidate) }))
        .sort((a, b) => b.score - a.score)[0];

    if (!bestCandidate || bestCandidate.score < 20) return [];

    return aggregateDateSeriesToMonthlyRows(bestCandidate.data, selectedYears);
}

function aggregateRawChangeRows(changeRows) {
    const buckets = new Map();

    for (const change of changeRows) {
        const date = new Date(
            change.plannedStartDate ||
            change.plannedEndDate ||
            change.actualStartDate ||
            change.actualEndDate
        );
        if (Number.isNaN(date.getTime())) continue;

        const year = date.getUTCFullYear();
        const monthIdx = date.getUTCMonth();
        const key = `${year}-${monthIdx}`;

        if (!buckets.has(key)) {
            buckets.set(key, {
                month: `${MONTH_LABELS[monthIdx]} ${year}`,
                year,
                monthIdx,
                rf: null,
                releases: 0,
                releasesTotal: 0,
                headcount: null,
                calDays: defaultCalendarDays(year, monthIdx),
                ytdRF: null,
                ytdReleases: null,
                ytdDays: null,
                ytdAvgHeadcount: null,
                change: null
            });
        }

        const bucket = buckets.get(key);
        bucket.releasesTotal += 1;
        if (isProductionChange(change.productionSystem)) {
            bucket.releases += 1;
        }
    }

    const rows = [...buckets.values()].sort((a, b) => (a.year - b.year) || (a.monthIdx - b.monthIdx));
    return populateYtdAndChange(rows);
}

function extractSscMonthRows(payload) {
    if (Array.isArray(payload)) return payload;
    if (!payload || typeof payload !== 'object') return [];

    if (Array.isArray(payload.months)) return payload.months;

    const nestedKeys = ['data', 'result', 'results', 'items'];
    for (const key of nestedKeys) {
        const value = payload[key];
        if (Array.isArray(value) && value.every(isObject)) return value;
        if (isObject(value) && Array.isArray(value.months)) return value.months;
    }

    return [];
}

function pickSscMetricKey(monthRows, preferredKey = 'sscChanges') {
    const candidates = [
        preferredKey,
        'sscChanges',
        'totalChanges',
        'nonSscChanges',
        'devOpsChanges',
        'automatedChanges',
        '222Changes'
    ].filter(Boolean);

    for (const key of [...new Set(candidates)]) {
        if (monthRows.some(row => Number.isFinite(toNumber(row?.[key])))) {
            return key;
        }
    }

    return null;
}

export function normalizeSscMetricsPayloadToMonthlyRows(payload, selectedYears = null, metricKey = 'sscChanges') {
    const monthRows = extractSscMonthRows(payload);
    if (!monthRows.length) return [];

    const selected = Array.isArray(selectedYears) && selectedYears.length > 0
        ? new Set(selectedYears.map(y => String(y)))
        : null;
    const selectedMetric = pickSscMetricKey(monthRows, metricKey);
    if (!selectedMetric) return [];

    const rows = monthRows
        .map(row => {
            const { year, monthIdx } = parseMonthYear(row);
            if (!Number.isInteger(year) || !Number.isInteger(monthIdx)) return null;
            if (selected && !selected.has(String(year))) return null;

            const releases = toNumber(row[selectedMetric]);
            if (!Number.isFinite(releases)) return null;

            return {
                month: `${MONTH_LABELS[monthIdx]} ${year}`,
                year,
                monthIdx,
                rf: null,
                releases,
                releasesTotal: toNumber(row.totalChanges),
                headcount: null,
                calDays: defaultCalendarDays(year, monthIdx),
                ytdRF: null,
                ytdReleases: null,
                ytdDays: null,
                ytdAvgHeadcount: null,
                change: null
            };
        })
        .filter(Boolean)
        .sort((a, b) => (a.year - b.year) || (a.monthIdx - b.monthIdx));

    return populateYtdAndChange(rows);
}

function extractReleaseFrequencyV1Rows(payload) {
    if (Array.isArray(payload)) return payload;
    if (!payload || typeof payload !== 'object') return [];

    const knownArrayKeys = ['rows', 'data', 'items', 'results', 'content', 'records'];
    for (const key of knownArrayKeys) {
        if (Array.isArray(payload[key])) {
            return payload[key];
        }
    }

    return [];
}

function parseReleaseFrequencyV1Month(row) {
    const rawDate = getFirstDefined(row, ['date', 'month', 'period']);
    if (typeof rawDate === 'string') {
        const m = rawDate.trim().match(/^(\d{4})-(\d{1,2})$/);
        if (m) {
            const year = Number(m[1]);
            const monthIdx = Number(m[2]) - 1;
            if (Number.isInteger(year) && Number.isInteger(monthIdx) && monthIdx >= 0 && monthIdx <= 11) {
                return { year, monthIdx };
            }
        }
    }
    return parseMonthYear(row);
}

/**
 * Normalize /metrics/release-frequency/v1 payload (array of months with pdtppy/ytdPdtppy).
 */
export function normalizeReleaseFrequencyV1Payload(payload, selectedYears = null) {
    const rawRows = extractReleaseFrequencyV1Rows(payload);
    if (!rawRows.length) return [];

    const selected = Array.isArray(selectedYears) && selectedYears.length > 0
        ? new Set(selectedYears.map(y => String(y)))
        : null;

    const mapped = rawRows
        .map((row) => {
            if (!row || typeof row !== 'object') return null;
            const { year, monthIdx } = parseReleaseFrequencyV1Month(row);
            if (!Number.isInteger(year) || !Number.isInteger(monthIdx)) return null;
            if (selected && !selected.has(String(year))) return null;

            const monthly = isObject(row.pdtppy) ? row.pdtppy : {};
            const ytd = isObject(row.ytdPdtppy) ? row.ytdPdtppy : {};

            return {
                year,
                monthIdx,
                month: `${MONTH_LABELS[monthIdx]} ${year}`,
                rf: toNumber(getFirstDefined(monthly, ['value', 'rf', 'releaseFrequency'])),
                releases: toNumber(getFirstDefined(monthly, ['releasesCount', 'releases', 'releaseCount'])),
                headcount: toNumber(getFirstDefined(monthly, ['headcount', 'avgHeadcount', 'averageHeadcount'])),
                calDays: toNumber(getFirstDefined(monthly, ['calendarDays', 'calDays', 'daysInMonth'])) ?? defaultCalendarDays(year, monthIdx),
                ytdRF: toNumber(getFirstDefined(ytd, ['value', 'rf', 'releaseFrequencyYTD'])),
                ytdReleases: toNumber(getFirstDefined(ytd, ['releasesCount', 'releases', 'releaseCount'])),
                ytdDays: toNumber(getFirstDefined(ytd, ['calendarDays', 'calDays'])),
                ytdAvgHeadcount: toNumber(getFirstDefined(ytd, ['headcount', 'avgHeadcount', 'averageHeadcount'])),
                change: null
            };
        })
        .filter(Boolean)
        .sort((a, b) => (a.year - b.year) || (a.monthIdx - b.monthIdx));

    return normalizeReleaseFrequencyRows(mapped);
}

function parseYearMonthText(value) {
    if (typeof value !== 'string') return null;
    const match = value.trim().match(/^(\d{4})-(\d{1,2})$/);
    if (!match) return null;
    const year = Number(match[1]);
    const monthIdx = Number(match[2]) - 1;
    if (!Number.isInteger(year) || !Number.isInteger(monthIdx) || monthIdx < 0 || monthIdx > 11) {
        return null;
    }
    return { year, monthIdx };
}

/**
 * Normalize /metrics/release-frequency/v1/changes buckets:
 * [{ date: 'YYYY-MM', changes: [...] }, ...]
 */
export function normalizeReleaseFrequencyV1ChangesBuckets(buckets, selectedYears = null) {
    if (!Array.isArray(buckets) || buckets.length === 0) return [];

    const selected = Array.isArray(selectedYears) && selectedYears.length > 0
        ? new Set(selectedYears.map(y => String(y)))
        : null;

    const rows = buckets
        .map(bucket => {
            if (!bucket || typeof bucket !== 'object') return null;
            const parsed = parseYearMonthText(bucket.date || bucket.month || bucket.period);
            if (!parsed) return null;
            const { year, monthIdx } = parsed;
            if (selected && !selected.has(String(year))) return null;

            const changes = Array.isArray(bucket.changes) ? bucket.changes : [];
            const releasesTotal = changes.length;
            const releases = changes.filter(change => isProductionChange(change?.productionSystem)).length;

            return {
                year,
                monthIdx,
                month: `${MONTH_LABELS[monthIdx]} ${year}`,
                rf: null,
                releases,
                releasesTotal,
                headcount: null,
                calDays: defaultCalendarDays(year, monthIdx),
                ytdRF: null,
                ytdReleases: null,
                ytdDays: null,
                ytdAvgHeadcount: null,
                change: null
            };
        })
        .filter(Boolean)
        .sort((a, b) => (a.year - b.year) || (a.monthIdx - b.monthIdx));

    return normalizeReleaseFrequencyRows(rows);
}

function extractPodsV1Rows(payload) {
    if (Array.isArray(payload)) return payload;
    if (!payload || typeof payload !== 'object') return [];

    const knownArrayKeys = ['rows', 'data', 'items', 'results', 'content', 'records', 'pods'];
    for (const key of knownArrayKeys) {
        if (Array.isArray(payload[key])) {
            return payload[key];
        }
    }

    return [];
}

function isYearMonthValuesMap(values) {
    if (!isObject(values)) return false;
    const keys = Object.keys(values);
    if (keys.length === 0) return false;
    return keys.some(key => parseYearMonthText(key));
}

function findPodsMetricsPdtppyValues(payload, depth = 0) {
    if (!isObject(payload) || depth > 5) return null;

    const directCandidates = [
        payload?.metrics?.pdtppy?.values,
        payload?.pdtppy?.values,
        payload?.metrics?.values,
        payload?.values
    ];

    for (const candidate of directCandidates) {
        if (isYearMonthValuesMap(candidate)) {
            return candidate;
        }
    }

    for (const value of Object.values(payload)) {
        if (!isObject(value)) continue;
        const found = findPodsMetricsPdtppyValues(value, depth + 1);
        if (found) return found;
    }

    return null;
}

/**
 * Normalize /pods/v1 payload by aggregating pdtppy month values across pods.
 */
export function normalizePodsV1Payload(payload, selectedYears = null) {
    const pods = extractPodsV1Rows(payload);
    if (!pods.length) return [];

    const selected = Array.isArray(selectedYears) && selectedYears.length > 0
        ? new Set(selectedYears.map(y => String(y)))
        : null;

    const bucketMap = new Map();

    for (const pod of pods) {
        const values = pod?.metrics?.pdtppy?.values;
        if (!values || typeof values !== 'object') continue;

        for (const [monthKey, monthData] of Object.entries(values)) {
            const parsed = parseYearMonthText(monthKey);
            if (!parsed) continue;
            const { year, monthIdx } = parsed;
            if (selected && !selected.has(String(year))) continue;

            const key = `${year}-${monthIdx}`;
            if (!bucketMap.has(key)) {
                bucketMap.set(key, {
                    year,
                    monthIdx,
                    month: `${MONTH_LABELS[monthIdx]} ${year}`,
                    rf: null,
                    releases: 0,
                    releasesTotal: 0,
                    headcount: 0,
                    calDays: null,
                    ytdRF: null,
                    ytdReleases: null,
                    ytdDays: null,
                    ytdAvgHeadcount: null,
                    change: null
                });
            }

            const bucket = bucketMap.get(key);
            const parameters = monthData?.parameters || {};
            const releases = toNumber(getFirstDefined(parameters, ['releasesNumber', 'releases', 'releaseCount']));
            const headcount = toNumber(getFirstDefined(parameters, ['headcount', 'avgHeadcount', 'averageHeadcount']));
            const days = toNumber(getFirstDefined(parameters, ['days', 'calendarDays', 'calDays']));

            if (Number.isFinite(releases)) {
                bucket.releases += releases;
                bucket.releasesTotal += releases;
            }
            if (Number.isFinite(headcount)) {
                bucket.headcount += headcount;
            }
            if (Number.isFinite(days)) {
                bucket.calDays = days;
            }
        }
    }

    const rows = [...bucketMap.values()]
        .map(row => ({
            ...row,
            headcount: Number.isFinite(row.headcount) && row.headcount > 0 ? row.headcount : null,
            calDays: Number.isFinite(row.calDays) && row.calDays > 0
                ? row.calDays
                : defaultCalendarDays(row.year, row.monthIdx)
        }))
        .sort((a, b) => (a.year - b.year) || (a.monthIdx - b.monthIdx));

    return normalizeReleaseFrequencyRows(rows);
}

/**
 * Normalize /pods/v1/metrics payload.
 * Supports:
 *  - { metrics: { pdtppy: { values: { 'YYYY-MM': { value, parameters } } } } }
 *  - { pdtppy: { values: { ... } } }
 *  - Wrapper objects where pdtppy.values is nested one level deeper.
 */
export function normalizePodsV1MetricsPayload(payload, selectedYears = null) {
    if (Array.isArray(payload)) {
        return normalizePodsV1Payload(payload, selectedYears);
    }

    const values = findPodsMetricsPdtppyValues(payload);
    if (!values) return [];

    const selected = Array.isArray(selectedYears) && selectedYears.length > 0
        ? new Set(selectedYears.map(y => String(y)))
        : null;

    const rows = Object.entries(values)
        .map(([monthKey, monthData]) => {
            const parsed = parseYearMonthText(monthKey);
            if (!parsed) return null;
            const { year, monthIdx } = parsed;
            if (selected && !selected.has(String(year))) return null;

            const parameters = isObject(monthData?.parameters) ? monthData.parameters : {};
            const releases = toNumber(getFirstDefined(parameters, ['releasesNumber', 'releasesCount', 'releases', 'releaseCount']))
                ?? toNumber(getFirstDefined(monthData || {}, ['releasesNumber', 'releasesCount', 'releases', 'releaseCount']));
            const headcount = toNumber(getFirstDefined(parameters, ['headcount', 'avgHeadcount', 'averageHeadcount']))
                ?? toNumber(getFirstDefined(monthData || {}, ['headcount', 'avgHeadcount', 'averageHeadcount']));
            const calDays = toNumber(getFirstDefined(parameters, ['days', 'calendarDays', 'calDays']))
                ?? toNumber(getFirstDefined(monthData || {}, ['days', 'calendarDays', 'calDays']))
                ?? defaultCalendarDays(year, monthIdx);
            const rfValue = toNumber(getFirstDefined(monthData || {}, ['value', 'rf', 'releaseFrequency']));

            return {
                month: `${MONTH_LABELS[monthIdx]} ${year}`,
                year,
                monthIdx,
                rf: rfValue,
                releases,
                releasesTotal: releases,
                headcount,
                calDays,
                ytdRF: null,
                ytdReleases: null,
                ytdDays: null,
                ytdAvgHeadcount: null,
                change: null
            };
        })
        .filter(Boolean)
        .sort((a, b) => (a.year - b.year) || (a.monthIdx - b.monthIdx));

    return normalizeReleaseFrequencyRows(rows);
}

export function normalizeReleaseFrequencyRows(payload) {
    const rawRows = extractReleaseFrequencyRows(payload);
    if (rawRows.length > 0 && rawRows.every(isRawChangeRow)) {
        return aggregateRawChangeRows(rawRows);
    }

    const rows = rawRows
        .map(normalizeSingleRow)
        .filter(Boolean)
        .sort((a, b) => (a.year - b.year) || (a.monthIdx - b.monthIdx));

    let currentYear = null;
    let runningReleases = 0;
    let runningDays = 0;
    let runningHeadcountSum = 0;
    let runningHeadcountCount = 0;

    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (row.year !== currentYear) {
            currentYear = row.year;
            runningReleases = 0;
            runningDays = 0;
            runningHeadcountSum = 0;
            runningHeadcountCount = 0;
        }

        if (Number.isFinite(row.releases)) runningReleases += row.releases;
        if (Number.isFinite(row.calDays)) runningDays += row.calDays;
        if (Number.isFinite(row.headcount)) {
            runningHeadcountSum += row.headcount;
            runningHeadcountCount++;
        }

        if (!Number.isFinite(row.ytdReleases) && Number.isFinite(runningReleases)) {
            row.ytdReleases = runningReleases;
        }
        if (!Number.isFinite(row.ytdDays) && Number.isFinite(runningDays)) {
            row.ytdDays = runningDays;
        }

        if (!Number.isFinite(row.ytdRF)) {
            const avgHeadcount = Number.isFinite(row.ytdAvgHeadcount)
                ? row.ytdAvgHeadcount
                : (runningHeadcountCount > 0 ? runningHeadcountSum / runningHeadcountCount : null);
            row.ytdRF = computeReleaseFrequency(row.ytdReleases, avgHeadcount, row.ytdDays);
        }

        const prev = i > 0 && rows[i - 1].year === row.year ? rows[i - 1] : null;
        if (!Number.isFinite(row.change) && prev) {
            if (Number.isFinite(row.rf) && Number.isFinite(prev.rf)) {
                row.change = Number((row.rf - prev.rf).toFixed(1));
            } else if (Number.isFinite(row.releases) && Number.isFinite(prev.releases)) {
                row.change = row.releases - prev.releases;
            } else {
                row.change = null;
            }
        }
    }

    return rows;
}
