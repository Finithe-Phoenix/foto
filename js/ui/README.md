# UI Module

This folder contains the user interface modules extracted from `dashboard.html`.

## Files

### 1. **theme.js** (53 lines, 1.8KB)
Theme management system for dark/light mode switching.

**Exports:**
- `toggleTheme()` - Toggle between dark and light themes
- `loadTheme()` - Load saved theme from localStorage
- `getChartColors()` - Get chart colors based on current theme
- `updateChartColors()` - Update Chart.js colors when theme changes

**Storage:** Uses `localStorage.theme`

---

### 2. **i18n.js** (414 lines, 18KB)
Internationalization system with translations for English, Spanish, and Chinese.

**Exports:**
- `i18n` (object) - Main i18n object with translations and methods
  - `currentLang` - Current language
  - `translations` - Object with en/es/zh translations
  - `t(key)` - Translate key to current language
  - `setLang(lang)` - Set language and update UI
  - `updateUI()` - Update all elements with data-i18n attributes
  - `updateChartLabels()` - Update chart labels to current language
- `toggleLangDropdown()` - Toggle language selector dropdown
- `setLanguage(lang)` - Set language (wrapper for i18n.setLang)
- `getCurrentLanguage()` - Get current language code

**Storage:** Uses `localStorage.lang`

**Translation Keys:**
- Navigation: `nav.*`
- Buttons: `btn.*`
- Config: `config.*`
- Labels: `label.*`
- Sections: `section.*`
- Charts: `chart.*`
- Table: `table.*`
- Levels: `level.*`
- Messages: `msg.*`
- Presets: `preset.*`
- Impact: `impact.*`

---

### 3. **sidebar.js** (67 lines, 2.5KB)
Sidebar navigation and view switching.

**Exports:**
- `toggleSidebar()` - Toggle sidebar collapsed state
- `initSidebar()` - Initialize sidebar state from localStorage
- `switchView(viewName)` - Switch between views (home, individual, bulk, etc.)

**Storage:** Uses `localStorage.sidebarCollapsed`

**Supported Views:**
- `home` - Home dashboard
- `individual` - Individual analysis
- `bulk` - Team analysis
- `quickstats` - Quick statistics
- `country` - Country overview
- `personal` - Personal calendar
- `distribution` - Distribution view
- `dora` - DORA metrics

---

### 4. **breadcrumb.js** (22 lines, 1.0KB)
Breadcrumb navigation update.

**Exports:**
- `updateBreadcrumb(view)` - Update breadcrumb based on current view

---

### 5. **filters.js** (239 lines, 8.1KB)
Date range filters and weekend toggle functionality.

**Exports:**
- `originalData` (object) - Backup of original data before filtering
- `dateFilterActive` (boolean) - Whether date filter is active
- `includeWeekends` (boolean) - Whether to include weekends
- `toggleWeekends()` - Toggle weekend inclusion
- `showDateFilter()` - Show date filter bar
- `hideDateFilter()` - Hide date filter bar
- `setDatePreset(days)` - Set date preset (7, 14, 30, 90 days, or 0 for all)
- `applyDateFilter()` - Apply date filter to data
- `resetDateFilter()` - Reset filter and restore original data
- `updateDateFilterInfo(from, to, days, extra)` - Update filter info display

**Dependencies:**
- Requires global `allData` object
- Requires global `currentView` variable
- Calls `updateIndividualView()` and `updateBulkView()` if available
- Calls `showToast()` if available

---

### 6. **progress.js** (238 lines, 7.7KB)
Loading progress bars and loading overlay.

**Exports:**
- `showLoadingProgress(config)` - Show detailed progress bar
  - Config options:
    - `totalItems` - Total number of items
    - `showDetails` - Show detailed info
    - `initialPhrase` - Initial loading phrase
- `updateProgress(percent, current, total, task)` - Update progress bar
- `formatTimeRemaining(seconds)` - Format time remaining
- `hideLoadingProgress()` - Hide loading overlay
- `showLoading(show, text)` - Legacy loading function
- `hideLoading()` - Legacy hide loading function

**Features:**
- Animated progress bar with ETA
- Rotating loading phrases in 3 languages
- Time estimation based on progress
- Detailed progress tracking (current/total items)

**Dependencies:**
- Uses global `i18n` object if available for language detection

---

### 7. **toast.js** (30 lines, 1.1KB)
Toast notification system.

**Exports:**
- `showToast(message, type)` - Show toast notification
  - Types: `success`, `error`
- `hideToast()` - Hide all toasts

**Features:**
- Auto-dismiss after 3.5 seconds
- Success/Error styling
- Multiple toasts supported

---

### 8. **tooltip.js** (28 lines, 1.0KB)
Tooltip system for hover information.

**Exports:**
- `showTooltip(event, text)` - Show tooltip at mouse position
- `hideTooltip()` - Hide tooltip

---

## Usage Example

```javascript
// Import modules
import { toggleTheme, loadTheme } from './js/ui/theme.js';
import { i18n, setLanguage } from './js/ui/i18n.js';
import { switchView, initSidebar } from './js/ui/sidebar.js';
import { showDateFilter, applyDateFilter } from './js/ui/filters.js';
import { showLoadingProgress, updateProgress, hideLoadingProgress } from './js/ui/progress.js';
import { showToast } from './js/ui/toast.js';
import { showTooltip, hideTooltip } from './js/ui/tooltip.js';

// Initialize
loadTheme();
initSidebar();
i18n.updateUI();

// Switch view
switchView('individual');

// Show loading
showLoadingProgress({
    totalItems: 100,
    showDetails: true
});

// Update progress
updateProgress(50, 50, 100, 'Processing user data...');

// Hide loading
hideLoadingProgress();

// Show notification
showToast('Data loaded successfully!', 'success');
```

## Dependencies

These modules have minimal dependencies:
- **Chart.js** (for `theme.js` updateChartColors)
- **DOM elements** with specific IDs (listed in each module)
- **Global variables** (optional, listed in each module)

## Storage

The following localStorage keys are used:
- `theme` - Current theme (dark/light)
- `lang` - Current language (en/es/zh)
- `sidebarCollapsed` - Sidebar collapsed state (true/false)

## Total Size

- **8 files**
- **1,091 lines** of code
- **~41KB** total

## Source

Extracted from `/Users/danieleduardogonzalezramirez/Documents/GitHub/foto/dashboard.html`

Lines extracted:
- `theme.js`: Lines 4866-4869
- `i18n.js`: Lines 4415-4815
- `sidebar.js`: Lines 4872-4879, 5192+
- `breadcrumb.js`: Lines 4887-4899
- `filters.js`: Lines 12847-13019
- `progress.js`: Lines 14958-15089
- `toast.js`: Line 6316
- `tooltip.js`: Lines 6317-6318
