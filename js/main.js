/**
 * Copilot Analytics Dashboard - Main Entry Point
 * HSBC Mexico
 *
 * Este archivo inicializa y conecta todos los módulos del dashboard.
 */

// ═══════════════════════════════════════════════════════════════
// IMPORTS
// ═══════════════════════════════════════════════════════════════

// Core
import { initCacheDB, clearCache } from './cache.js';
import { currentUser, checkSavedSession, handleLogin, handleLogout, updateUserUI, toggleUserDropdown } from './auth.js';
import { debounce, formatRelativeDate, isWeekend } from './utils.js';

// UI
import { loadTheme, toggleTheme, updateChartColors } from './ui/theme.js';
import { i18n, setLanguage, toggleLangDropdown } from './ui/i18n.js';
import { initSidebar, toggleSidebar, switchView } from './ui/sidebar.js';
import { updateBreadcrumb } from './ui/breadcrumb.js';
import { showDateFilter, hideDateFilter, setDatePreset, applyDateFilter, resetDateFilter, toggleWeekends } from './ui/filters.js';
import { showLoadingProgress, updateProgress, hideLoadingProgress, showLoading, hideLoading } from './ui/progress.js';
import { showToast } from './ui/toast.js';
import { showTooltip, hideTooltip } from './ui/tooltip.js';
import { toggleMobileMenu, closeMobileMenu, minimizeAllCharts } from './ui/mobile.js';

// Charts
import { initCharts, initHomeChart, initCountryCharts, loadRecentActivity, resizeAllCharts, refreshIndividualCharts, refreshBulkCharts, refreshCountryCharts, refreshDistributionCharts } from './charts.js';

// Data Management
import { clearData, clearDistributionData, loadCSVFile } from './data.js';

// Table
import { showQuartile } from './table.js';

// Period Navigation
import { setCountryPeriod, navigateCountryPeriod, goToCountryToday } from './period-navigation.js';

// API
import { fetchIndividualData } from './api/individual.js';
import { fetchBulkData, filterTable, sortTable, exportData } from './api/bulk.js';
import { fetchPersonalData, setPersonalPeriod, navigatePersonalPeriod, goToPersonalToday, togglePersonalWeekends, clearPersonalData } from './api/personal.js';
import { fetchCountryData, toggleCountryWeekends, clearCountryData, openCountryPPTXConfigModal, closeCountryPPTXModal, updateCountryPPTXSummary, generateCountryPPTX } from './api/country.js';
import { fetchDistributionData, generateDistributionPPTX } from './api/distribution.js';
import { fetchQuickstatsData, setQuickstatsPreset, exportQuickstatsCSV } from './api/quickstats.js';
import { loadDORAData, exportDORAData, exportDORAPPTX, initDORACharts } from './api/dora.js';
import {
    loadReleaseFreqData,
    loadReleaseFreqDataFromPayload,
    loadReleaseFreqMetricsFromPayload,
    loadReleaseFreqSscMetricsFromPayload,
    loadReleaseFreqV1Payload,
    loadReleaseFreqV1ChangesPayload,
    loadReleaseFreqPodsMetricsPayload,
    loadReleaseFreqPodPayload,
    loadReleaseFreqPodMembersPayload,
    loadReleaseFreqPodChangesPayload,
    loadReleaseFreqPodsPayload,
    generateReleaseFreqPPTX,
    fetchReleaseFreqPodById,
    fetchReleaseFreqPodMembersById,
    fetchReleaseFreqPodChangesById,
    fetchReleaseFreqChangeById,
    fetchReleaseFreqV1ChangesByMonth,
    toggleRFChart,
    exportReleaseFreqCSV
} from './api/release-frequency.js';
import { cancelCurrentFetch } from './api/user.js';

// PPTX
import { openPPTXConfigModal, closePPTXConfigModal, updatePPTXMonthValue, updatePPTXSummary, resetPPTXConfig } from './pptx.js';
import { generatePPTX, generateExecutivePPTX } from './pptx-generators.js';

// ═══════════════════════════════════════════════════════════════
// VARIABLES GLOBALES
// ═══════════════════════════════════════════════════════════════

// Importar y re-exportar el estado compartido desde data-store
import { appState, allData, personalData, countryData, distributionData, quickstatsData, doraData, releaseFreqData } from './data-store.js';
export { appState, allData, personalData, countryData, distributionData, quickstatsData, doraData, releaseFreqData };

// ═══════════════════════════════════════════════════════════════
// INICIALIZACIÓN
// ═══════════════════════════════════════════════════════════════

/**
 * Inicializa la aplicación cuando el DOM está listo
 */
async function initializeApp() {
    try {
        console.log('[Main] Inicializando aplicación...');

        // Inicializar cache
        await initCacheDB();
        console.log('[Main] ✓ Cache inicializado');

        // Cargar tema
        loadTheme();
        console.log('[Main] ✓ Tema cargado');

        // Inicializar sidebar
        initSidebar();
        console.log('[Main] ✓ Sidebar inicializado');

        // Actualizar UI con idioma actual
        i18n.updateUI();
        console.log('[Main] ✓ Idioma configurado:', i18n.currentLang);

        // Verificar sesión guardada
        checkSavedSession();
        console.log('[Main] ✓ Sesión verificada');

        // Configurar event listeners
        setupEventListeners();
        console.log('[Main] ✓ Event listeners configurados');

        // Marcar como inicializado
        appState.initialized = true;
        console.log('[Main] ✅ Aplicación inicializada correctamente');

        // Si hay usuario logueado, cargar vista home
        if (currentUser) {
            await loadHomeData();
        }

    } catch (error) {
        console.error('[Main] ❌ Error inicializando aplicación:', error);
        showToast('Error al inicializar la aplicación', 'error');
    }
}

/**
 * Configura todos los event listeners globales
 */
function setupEventListeners() {
    // Resize de gráficos al cambiar tamaño de ventana
    window.addEventListener('resize', debounce(() => {
        if (appState.currentView !== 'home') {
            resizeAllCharts();
        }
    }, 250));

    // Cerrar dropdowns al hacer click fuera
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.lang-selector')) {
            const dropdown = document.getElementById('langDropdown');
            if (dropdown && dropdown.classList.contains('visible')) {
                toggleLangDropdown();
            }
        }

        if (!e.target.closest('.user-panel')) {
            const dropdown = document.getElementById('userDropdown');
            if (dropdown && dropdown.classList.contains('visible')) {
                dropdown.classList.remove('visible');
            }
        }
    });

    // Cerrar tooltips al hacer scroll
    window.addEventListener('scroll', hideTooltip);
}

/**
 * Carga los datos de la vista Home
 */
async function loadHomeData() {
    try {
        console.log('[Main] Cargando datos de Home...');

        // Mostrar dashboard
        document.getElementById('appContainer').classList.add('visible');
        document.getElementById('loginScreen').classList.add('hidden');

        // Cargar vista home
        switchView('home');

        // Initialize all charts (empty) so they render when views are shown
        initCharts();
        initCountryCharts();
        initDORACharts();

        // Update date
        const dateEl = document.getElementById('homeCurrentDate');
        if (dateEl) {
            const lang = i18n.currentLang || 'en';
            const opts = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
            dateEl.textContent = new Date().toLocaleDateString(
                lang === 'es' ? 'es-MX' : lang === 'zh' ? 'zh-CN' : 'en-US',
                opts
            );
        }

        // Update user name
        const nameEl = document.getElementById('homeUserName');
        if (nameEl && currentUser) {
            const firstName = (currentUser.name || currentUser.displayName || 'User').split(' ')[0];
            nameEl.textContent = firstName;
        }

        // Calculate stats from available data
        const copilotDaysEl = document.getElementById('homeCopilotDays');
        const totalCommitsEl = document.getElementById('homeTotalCommits');
        const streakEl = document.getElementById('homeStreak');
        const productivityEl = document.getElementById('homeProductivity');

        // Try to get data from personalData or allData
        let copilotDaysCount = 0;
        let totalCommitsCount = 0;
        let streakCount = 0;
        let productivityValue = 0;
        let hasRealData = false;

        // Check if we have personal data loaded
        if (personalData && personalData.activity && Object.keys(personalData.activity).length > 0) {
            hasRealData = true;
            copilotDaysCount = Object.values(personalData.activity).filter(v => v === true).length;
            totalCommitsCount = personalData.commits ? Object.values(personalData.commits).reduce((a, b) => a + b, 0) : 0;

            // Calculate streak
            const sortedDates = Object.keys(personalData.commits || {}).sort().reverse();
            for (const date of sortedDates) {
                if (personalData.commits[date] > 0) streakCount++;
                else break;
            }

            // Calculate productivity boost
            if (copilotDaysCount > 0 && totalCommitsCount > 0) {
                const daysWithCopilot = Object.entries(personalData.activity || {}).filter(([d, v]) => v && personalData.commits && personalData.commits[d] > 0);
                const daysWithoutCopilot = Object.entries(personalData.activity || {}).filter(([d, v]) => !v && personalData.commits && personalData.commits[d] > 0);

                const avgWith = daysWithCopilot.length > 0 ? daysWithCopilot.reduce((s, [d]) => s + (personalData.commits[d] || 0), 0) / daysWithCopilot.length : 0;
                const avgWithout = daysWithoutCopilot.length > 0 ? daysWithoutCopilot.reduce((s, [d]) => s + (personalData.commits[d] || 0), 0) / daysWithoutCopilot.length : 0;

                if (avgWithout > 0) {
                    productivityValue = ((avgWith - avgWithout) / avgWithout) * 100;
                }
            }
        } else if (allData && allData.users && allData.users.length > 0) {
            // Use bulk data if available
            hasRealData = true;
            const firstUser = allData.users[0];
            if (firstUser) {
                copilotDaysCount = firstUser.copilotDays || 0;
                totalCommitsCount = firstUser.totalCommits || 0;
                productivityValue = firstUser.productivityBoost || 0;
            }
        }

        // Update UI with real data or placeholder
        if (copilotDaysEl) copilotDaysEl.textContent = hasRealData && copilotDaysCount > 0 ? copilotDaysCount : '--';
        if (totalCommitsEl) totalCommitsEl.textContent = hasRealData && totalCommitsCount > 0 ? totalCommitsCount : '--';
        if (streakEl) streakEl.textContent = hasRealData && streakCount > 0 ? streakCount : '--';
        if (productivityEl) {
            if (hasRealData && productivityValue !== 0) {
                productivityEl.textContent = (productivityValue > 0 ? '+' : '') + productivityValue.toFixed(0) + '%';
            } else {
                productivityEl.textContent = '--';
            }
        }

        // Inicializar gráfico de home
        initHomeChart(hasRealData);

        // Cargar actividad reciente
        await loadRecentActivity();

        console.log('[Main] ✓ Vista Home cargada');
    } catch (error) {
        console.error('[Main] Error cargando vista Home:', error);
        showToast('Error al cargar la vista principal', 'error');
    }
}

// ═══════════════════════════════════════════════════════════════
// EXPORTS GLOBALES PARA EL HTML
// ═══════════════════════════════════════════════════════════════

/**
 * Expone funciones al scope global para que puedan ser llamadas desde el HTML
 * (para compatibilidad con onclick, onsubmit, etc.)
 */
window.dashboard = {
    // Auth
    handleLogin,
    handleLogout,
    toggleUserDropdown,

    // UI
    toggleTheme,
    toggleLangDropdown,
    setLanguage,
    toggleSidebar,
    switchView,
    showToast,
    showTooltip,
    hideTooltip,

    // Mobile/UI
    toggleMobileMenu,
    closeMobileMenu,
    minimizeAllCharts,

    // Data Management
    clearData,
    clearCountryData,
    clearPersonalData,
    clearDistributionData,
    loadHomeData,
    loadCSVFile,
    cancelCurrentFetch,

    // Table/Filters
    filterTable,
    sortTable,
    showQuartile,

    // Filters
    showDateFilter,
    hideDateFilter,
    setDatePreset,
    applyDateFilter,
    resetDateFilter,
    toggleWeekends,

    // Exports
    exportData,
    exportQuickstatsCSV,
    exportDORAData,
    exportDORAPPTX,

    // PPTX Config Modal
    openPPTXConfigModal,
    closePPTXConfigModal,
    updatePPTXMonthValue,
    updatePPTXSummary,
    resetPPTXConfig,

    // PPTX Generators
    generatePPTX,
    generateExecutivePPTX,
    openCountryPPTXConfigModal,
    closeCountryPPTXModal,
    generateCountryPPTX,
    generateDistributionPPTX,
    updateCountryPPTXSummary,

    // Period Navigation
    setCountryPeriod,
    navigateCountryPeriod,
    goToCountryToday,
    setPersonalPeriod,
    navigatePersonalPeriod,
    goToPersonalToday,
    toggleCountryWeekends,
    togglePersonalWeekends,
    setQuickstatsPreset,

    // API Data Fetching
    fetchIndividualData,
    fetchBulkData,
    fetchPersonalData,
    fetchCountryData,
    fetchDistributionData,
    fetchQuickstatsData,
    loadDORAData,
    loadReleaseFreqData,
    loadReleaseFreqDataFromPayload,
    loadReleaseFreqMetricsFromPayload,
    loadReleaseFreqSscMetricsFromPayload,
    loadReleaseFreqV1Payload,
    loadReleaseFreqV1ChangesPayload,
    loadReleaseFreqPodsMetricsPayload,
    loadReleaseFreqPodPayload,
    loadReleaseFreqPodMembersPayload,
    loadReleaseFreqPodChangesPayload,
    loadReleaseFreqPodsPayload,
    fetchReleaseFreqPodById,
    fetchReleaseFreqPodMembersById,
    fetchReleaseFreqPodChangesById,
    fetchReleaseFreqChangeById,
    fetchReleaseFreqV1ChangesByMonth,
    toggleRFChart,
    generateReleaseFreqPPTX,
    exportReleaseFreqCSV,

    // Charts
    refreshIndividualCharts,
    refreshBulkCharts,
    refreshCountryCharts,
    refreshDistributionCharts,

    // Utils
    formatRelativeDate,
    isWeekend,

    // Estado
    appState,
    allData,
    personalData,
    countryData,
    distributionData,
    quickstatsData,
    doraData,
    releaseFreqData
};

// ═══════════════════════════════════════════════════════════════
// START
// ═══════════════════════════════════════════════════════════════

// Inicializar cuando el DOM esté listo
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    // El DOM ya está cargado
    initializeApp();
}

console.log('[Main] 🚀 Módulo principal cargado');
