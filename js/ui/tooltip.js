// ═══════════════════════════════════════════════════════════════════════════
// TOOLTIP SYSTEM
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Show tooltip at mouse position
 * @param {Event} e - Mouse event
 * @param {string} t - Tooltip text
 */
export function showTooltip(e, t) {
    const tt = document.getElementById('tooltip');
    if (!tt) return;

    tt.textContent = t;
    tt.style.left = e.pageX + 12 + 'px';
    tt.style.top = e.pageY - 28 + 'px';
    tt.classList.add('active');
}

/**
 * Hide tooltip
 */
export function hideTooltip() {
    const tt = document.getElementById('tooltip');
    if (tt) {
        tt.classList.remove('active');
    }
}
