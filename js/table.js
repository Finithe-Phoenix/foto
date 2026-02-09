/**
 * Table Utilities
 * HSBC Mexico
 *
 * Funciones para manejo de tablas y filtros
 */

/**
 * Muestra un cuartil específico en la tabla
 * @param {string} quartile - Cuartil a mostrar (q1, q2, q3, q4, all)
 */
export function showQuartile(quartile) {
    // Actualizar botones de filtro
    document.querySelectorAll('.qf-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.quartile === quartile);
    });

    // Actualizar cards de cuartiles (visual feedback)
    document.querySelectorAll('.quartile-card-new').forEach(card => {
        const cardQ = card.classList.contains('q1') ? 'q1' :
                      card.classList.contains('q2') ? 'q2' :
                      card.classList.contains('q3') ? 'q3' : 'q4';
        if (quartile === 'all') {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        } else {
            const isSelected = cardQ === quartile;
            card.style.opacity = isSelected ? '1' : '0.5';
            card.style.transform = isSelected ? 'translateY(-4px)' : 'translateY(0)';
        }
    });

    // Filtrar filas de la tabla
    const rows = document.querySelectorAll('#bulkTableBody tr');
    rows.forEach(row => {
        if (quartile === 'all') {
            row.style.display = '';
        } else {
            const rowQ = row.dataset.quartile;
            row.style.display = rowQ === quartile ? '' : 'none';
        }
    });
}
