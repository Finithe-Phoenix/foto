// ═══════════════════════════════════════════════════════════════════════════
// BREADCRUMB NAVIGATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Update breadcrumb based on current view
 * @param {string} view - Current view name
 */
export function updateBreadcrumb(view) {
    const breadcrumbNames = {
        'home': 'Home',
        'individual': 'Individual Analysis',
        'bulk': 'Team Analysis',
        'country': 'Country Overview',
        'personal': 'My Calendar',
        'distribution': 'Distribution',
        'dora': 'DORA Metrics',
        'releaseFreq': 'Release Frequency'
    };

    const el = document.getElementById('breadcrumbCurrent');
    if (el) el.textContent = breadcrumbNames[view] || view;
}
