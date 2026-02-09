// ═══════════════════════════════════════════════════════════════════════════
// THEME MANAGEMENT (Dark/Light Mode)
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Toggle between dark and light themes
 */
export function toggleTheme() {
    const h = document.documentElement;
    const t = h.dataset.theme === 'dark' ? 'light' : 'dark';
    h.dataset.theme = t;
    localStorage.setItem('theme', t);
    updateChartColors();
}

/**
 * Load saved theme from localStorage
 */
export function loadTheme() {
    document.documentElement.dataset.theme = localStorage.getItem('theme') || 'dark';
}

/**
 * Get chart colors based on current theme
 * @returns {Object} Object with text and grid colors
 */
export function getChartColors() {
    const d = document.documentElement.dataset.theme === 'dark';
    return {
        text: d ? '#9898A6' : '#5A5A72',
        grid: d ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)'
    };
}

/**
 * Update Chart.js colors when theme changes
 * Requires global charts object to be available
 */
export function updateChartColors() {
    const c = getChartColors();

    // Update Chart.js defaults
    if (typeof Chart !== 'undefined') {
        Chart.defaults.color = c.text;
        Chart.defaults.borderColor = c.grid;
    }

    // Update all existing charts
    if (typeof charts !== 'undefined') {
        Object.values(charts.ind || {}).forEach(x => x?.update());
        Object.values(charts.bulk || {}).forEach(x => x?.update());
    }
}
