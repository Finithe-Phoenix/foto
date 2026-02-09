// ═══════════════════════════════════════════════════════════════════════════
// DATE FILTERS AND WEEKEND TOGGLE
// ═══════════════════════════════════════════════════════════════════════════

import { allData } from '../data-store.js';

// Global state for filters
export let originalData = { commits: {}, activity: {} };
export let dateFilterActive = false;
export let includeWeekends = true;

/**
 * Check if a date is a weekend
 * @param {string} dateStr - Date string in YYYY-MM-DD format
 * @returns {boolean} True if weekend
 */
function isWeekend(dateStr) {
    const day = new Date(dateStr).getDay();
    return day === 0 || day === 6;
}

/**
 * Toggle weekend inclusion in filters
 */
export function toggleWeekends() {
    includeWeekends = document.getElementById('includeWeekends').checked;
    // Re-apply filter if data exists
    if (Object.keys(originalData.commits).length > 0) {
        applyDateFilter();
    }
}

/**
 * Show date filter bar
 */
export function showDateFilter() {
    const bar = document.getElementById('dateFilterBar');
    if (bar) bar.classList.add('active');

    // Set default dates based on available data
    const allDates = [];
    if (typeof allData !== 'undefined') {
        Object.values(allData.commits || {}).forEach(cm => allDates.push(...Object.keys(cm)));
        Object.values(allData.activity || {}).forEach(ac => allDates.push(...Object.keys(ac)));

        if (allDates.length) {
            const sorted = [...new Set(allDates)].sort();
            const fromEl = document.getElementById('filterDateFrom');
            const toEl = document.getElementById('filterDateTo');

            if (fromEl) fromEl.value = sorted[0];
            if (toEl) toEl.value = sorted[sorted.length - 1];

            updateDateFilterInfo(sorted[0], sorted[sorted.length - 1], sorted.length);
        }
    }
}

/**
 * Hide date filter bar
 */
export function hideDateFilter() {
    const bar = document.getElementById('dateFilterBar');
    if (bar) bar.classList.remove('active');
}

/**
 * Set date preset (7, 30, 90 days, etc.)
 * @param {number} days - Number of days (0 = all)
 */
export function setDatePreset(days) {
    // Update active buttons
    document.querySelectorAll('.date-preset-btn').forEach(b => b.classList.remove('active'));
    if (event && event.target) {
        event.target.classList.add('active');
    }

    if (days === 0) {
        // Show all - restore original data
        resetDateFilter();
        return;
    }

    // Calculate dates based on available data
    const allDates = [];
    Object.values(originalData.commits).forEach(cm => allDates.push(...Object.keys(cm)));
    Object.values(originalData.activity).forEach(ac => allDates.push(...Object.keys(ac)));

    if (!allDates.length) return;

    const sorted = [...new Set(allDates)].sort();
    const maxDate = sorted[sorted.length - 1];
    const minDate = new Date(maxDate);
    minDate.setDate(minDate.getDate() - days + 1);

    const toEl = document.getElementById('filterDateTo');
    const fromEl = document.getElementById('filterDateFrom');

    if (toEl) toEl.value = maxDate;
    if (fromEl) fromEl.value = minDate.toISOString().split('T')[0];

    applyDateFilter();
}

/**
 * Apply date filter to data
 */
export function applyDateFilter() {
    const fromEl = document.getElementById('filterDateFrom');
    const toEl = document.getElementById('filterDateTo');

    const fromDate = fromEl ? fromEl.value : null;
    const toDate = toEl ? toEl.value : null;

    if (!fromDate || !toDate) {
        if (typeof showToast === 'function') {
            showToast('Selecciona ambas fechas', 'error');
        }
        return;
    }

    // Save original data if not already saved
    if (!dateFilterActive && typeof allData !== 'undefined') {
        originalData.commits = JSON.parse(JSON.stringify(allData.commits));
        originalData.activity = JSON.parse(JSON.stringify(allData.activity));
        dateFilterActive = true;
    }

    // Filter commits
    const filteredCommits = {};
    Object.entries(originalData.commits).forEach(([psid, dates]) => {
        filteredCommits[psid] = {};
        Object.entries(dates).forEach(([date, count]) => {
            if (date >= fromDate && date <= toDate) {
                // Exclude weekends if disabled
                if (!includeWeekends && isWeekend(date)) return;
                filteredCommits[psid][date] = count;
            }
        });
    });

    // Filter activity
    const filteredActivity = {};
    Object.entries(originalData.activity).forEach(([psid, dates]) => {
        filteredActivity[psid] = {};
        Object.entries(dates).forEach(([date, active]) => {
            if (date >= fromDate && date <= toDate) {
                // Exclude weekends if disabled
                if (!includeWeekends && isWeekend(date)) return;
                filteredActivity[psid][date] = active;
            }
        });
    });

    if (typeof allData !== 'undefined') {
        allData.commits = filteredCommits;
        allData.activity = filteredActivity;
    }

    // Count days in range (excluding weekends if applicable)
    let daysInRange = 0;
    const current = new Date(fromDate);
    const end = new Date(toDate);
    while (current <= end) {
        if (includeWeekends || (current.getDay() !== 0 && current.getDay() !== 6)) {
            daysInRange++;
        }
        current.setDate(current.getDate() + 1);
    }

    const weekendLabel = includeWeekends ? '' : '(solo días hábiles)';
    updateDateFilterInfo(fromDate, toDate, daysInRange, weekendLabel);

    // Update views
    if (typeof currentView !== 'undefined') {
        if (currentView === 'individual' && typeof updateIndividualView === 'function') {
            updateIndividualView();
        } else if (typeof updateBulkView === 'function') {
            updateBulkView();
        }
    }

    if (typeof showToast === 'function') {
        showToast(`Filtro aplicado: ${daysInRange} días`);
    }
}

/**
 * Reset date filter and restore original data
 */
export function resetDateFilter() {
    if (dateFilterActive && typeof allData !== 'undefined') {
        allData.commits = JSON.parse(JSON.stringify(originalData.commits));
        allData.activity = JSON.parse(JSON.stringify(originalData.activity));
        dateFilterActive = false;

        // Update info
        const allDates = [];
        Object.values(allData.commits).forEach(cm => allDates.push(...Object.keys(cm)));
        const sorted = [...new Set(allDates)].sort();

        if (sorted.length) {
            const fromEl = document.getElementById('filterDateFrom');
            const toEl = document.getElementById('filterDateTo');

            if (fromEl) fromEl.value = sorted[0];
            if (toEl) toEl.value = sorted[sorted.length - 1];

            updateDateFilterInfo(sorted[0], sorted[sorted.length - 1], sorted.length);
        }

        // Update views
        if (typeof currentView !== 'undefined') {
            if (currentView === 'individual' && typeof updateIndividualView === 'function') {
                updateIndividualView();
            } else if (typeof updateBulkView === 'function') {
                updateBulkView();
            }
        }

        if (typeof showToast === 'function') {
            showToast('Mostrando todos los datos');
        }
    }
}

/**
 * Update date filter info display
 * @param {string} from - Start date
 * @param {string} to - End date
 * @param {number} days - Number of days
 * @param {string} extra - Extra label (e.g., weekend info)
 */
export function updateDateFilterInfo(from, to, days, extra = '') {
    const info = document.getElementById('dateFilterInfo');
    if (info) {
        const fromStr = new Date(from).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
        const toStr = new Date(to).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
        info.textContent = `${fromStr} - ${toStr} (${days} días) ${extra}`;
    }
}
