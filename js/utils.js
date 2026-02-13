// ═══════════════════════════════════════════════════════════════
// UTILIDADES VARIAS
// ═══════════════════════════════════════════════════════════════

// Debounce helper for resize
export function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Format relative date (e.g., "2 days ago", "Yesterday")
export function formatRelativeDate(dateStr) {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return date.toLocaleDateString();
}

// Check if date is weekend (Saturday or Sunday)
export function isWeekend(dateStr) {
    if (!dateStr) return false;

    // Keep day calculation stable across timezones for YYYY-MM-DD strings.
    const normalized = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
        ? `${dateStr}T00:00:00Z`
        : dateStr;
    const day = new Date(normalized).getUTCDay();
    return day === 0 || day === 6;
}
