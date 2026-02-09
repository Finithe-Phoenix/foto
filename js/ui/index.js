// ═══════════════════════════════════════════════════════════════════════════
// UI MODULE - INDEX
// ═══════════════════════════════════════════════════════════════════════════
// Central export file for all UI modules

// Theme management
export {
    toggleTheme,
    loadTheme,
    getChartColors,
    updateChartColors
} from './theme.js';

// Internationalization
export {
    i18n,
    toggleLangDropdown,
    setLanguage,
    getCurrentLanguage
} from './i18n.js';

// Sidebar navigation
export {
    toggleSidebar,
    initSidebar,
    switchView
} from './sidebar.js';

// Breadcrumb
export {
    updateBreadcrumb
} from './breadcrumb.js';

// Date filters
export {
    originalData,
    dateFilterActive,
    includeWeekends,
    toggleWeekends,
    showDateFilter,
    hideDateFilter,
    setDatePreset,
    applyDateFilter,
    resetDateFilter,
    updateDateFilterInfo
} from './filters.js';

// Progress bars
export {
    showLoadingProgress,
    updateProgress,
    formatTimeRemaining,
    hideLoadingProgress,
    showLoading,
    hideLoading
} from './progress.js';

// Toast notifications
export {
    showToast,
    hideToast
} from './toast.js';

// Tooltips
export {
    showTooltip,
    hideTooltip
} from './tooltip.js';
