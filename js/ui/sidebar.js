// ═══════════════════════════════════════════════════════════════════════════
// SIDEBAR NAVIGATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Toggle sidebar collapsed state
 */
export function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('collapsed');
    localStorage.setItem('sidebarCollapsed', sidebar.classList.contains('collapsed'));
}

/**
 * Initialize sidebar state from localStorage
 */
export function initSidebar() {
    const collapsed = localStorage.getItem('sidebarCollapsed') === 'true';
    if (collapsed) {
        document.getElementById('sidebar').classList.add('collapsed');
    }
}

/**
 * Switch between different views
 * @param {string} v - View name (home, individual, bulk, country, personal, etc.)
 */
export function switchView(v) {
    // Get current view from global scope (requires currentView to be available)
    if (typeof currentView !== 'undefined' && currentView === v) return;

    const previousView = typeof currentView !== 'undefined' ? currentView : 'home';
    if (typeof window !== 'undefined') {
        window.currentView = v;
    }

    // Batch DOM updates
    requestAnimationFrame(() => {
        // Update sidebar nav items
        document.querySelectorAll('.nav-item[data-view]').forEach(item => {
            item.classList.toggle('active', item.dataset.view === v);
        });

        // Legacy view toggle buttons (if any remain)
        document.querySelectorAll('.view-toggle button').forEach(b => {
            b.classList.toggle('active', b.dataset.view === v);
        });

        // Hide ALL views including home and help
        const allViews = ['home', 'individual', 'bulk', 'quickstats', 'country', 'personal', 'distribution', 'dora', 'releaseFreq'];
        allViews.forEach(view => {
            const el = document.getElementById(`${view}View`);
            if (el) el.style.display = 'none';
        });

        // Show selected view
        const viewEl = document.getElementById(`${v}View`);
        if (viewEl) {
            viewEl.style.display = 'block';

            // Show all hidden sections within the view (charts, stats, etc.)
            // Match both HTML-authored "display:none" and JS-set "display: none" (with space)
            viewEl.querySelectorAll('[style*="display:none"], [style*="display: none"]').forEach(el => {
                // Skip file inputs (hidden for styling purposes)
                if (el.tagName === 'INPUT' && el.type === 'file') return;
                el.style.display = '';
            });
        }

        // Hide all config panels
        const configPanels = ['configIndividual', 'configBulk', 'configCountry', 'configPersonal', 'configDistribution', 'configDora', 'configReleaseFreq'];
        configPanels.forEach(id => {
            const panel = document.getElementById(id);
            if (panel) panel.style.display = 'none';
        });

        // Show relevant config panel
        const configMap = {
            'individual': 'configIndividual',
            'bulk': 'configBulk',
            'country': 'configCountry',
            'personal': 'configPersonal',
            'distribution': 'configDistribution',
            'dora': 'configDora',
            'releaseFreq': 'configReleaseFreq'
        };
        if (configMap[v]) {
            const configPanel = document.getElementById(configMap[v]);
            if (configPanel) configPanel.style.display = 'block';
        }

        // Show date filter bar for relevant views
        const dateFilterBar = document.getElementById('dateFilterBar');
        if (dateFilterBar) {
            const showFilter = ['individual', 'bulk', 'country', 'personal'].includes(v);
            dateFilterBar.style.display = showFilter ? 'flex' : 'none';
        }

        // Update breadcrumb if function is available
        if (typeof updateBreadcrumb === 'function') {
            updateBreadcrumb(v);
        }

        // Trigger resize so charts adapt to newly visible containers
        setTimeout(() => window.dispatchEvent(new Event('resize')), 100);
    });
}
