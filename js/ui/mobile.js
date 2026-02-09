/**
 * Mobile UI Utilities
 * HSBC Mexico
 *
 * Funciones para manejo de menú móvil y UI responsiva
 */

/**
 * Toggle del menú móvil
 */
export function toggleMobileMenu() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobileOverlay');
    const isOpen = sidebar.classList.contains('mobile-open');

    if (isOpen) {
        closeMobileMenu();
    } else {
        sidebar.classList.add('mobile-open');
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
    }
}

/**
 * Cerrar menú móvil
 */
export function closeMobileMenu() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('mobileOverlay');

    sidebar.classList.remove('mobile-open');
    overlay.classList.remove('active');
    document.body.style.overflow = '';
}

/**
 * Minimizar todos los gráficos maximizados
 */
export function minimizeAllCharts() {
    document.querySelectorAll('.chart-card.maximized').forEach(card => {
        card.classList.remove('maximized');
        const btn = card.querySelector('.chart-action-btn');
        if (btn) {
            btn.innerHTML = '&#x26F6;';
            btn.title = 'Maximizar';
        }
    });
    document.getElementById('chartOverlay').classList.remove('active');
}
