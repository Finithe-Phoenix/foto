// ═══════════════════════════════════════════════════════════════════════════
// TOAST NOTIFICATIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Show toast notification
 * @param {string} m - Message to display
 * @param {string} t - Type of toast (success, error)
 */
export function showToast(m, t = 'success') {
    const c = document.getElementById('toastContainer');
    if (!c) return;

    const e = document.createElement('div');
    e.className = `toast ${t}`;
    e.innerHTML = `<span>${t === 'success' ? 'OK' : 'Error'}</span><span>${m}</span>`;
    c.appendChild(e);

    setTimeout(() => e.remove(), 3500);
}

/**
 * Hide all toast notifications
 */
export function hideToast() {
    const c = document.getElementById('toastContainer');
    if (c) {
        c.innerHTML = '';
    }
}
