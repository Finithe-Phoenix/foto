/**
 * Period Navigation Utilities
 * HSBC Mexico
 *
 * Funciones para navegación y manejo de períodos (country view)
 */

/**
 * Establece el tipo de período para la vista de país
 * @param {string} period - Tipo de período (year, month, week, day)
 */
export function setCountryPeriod(period) {
    window.countryPeriodType = period;
    document.querySelectorAll('#countryPeriodNav .period-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.period === period);
    });
    checkAndLoadCountryData();
}

/**
 * Navega hacia adelante o atrás en el período actual
 * @param {number} direction - Dirección (-1 para atrás, 1 para adelante)
 */
export function navigateCountryPeriod(direction) {
    const date = window.countryCurrentDate;
    const period = window.countryPeriodType;

    switch (period) {
        case 'year':
            date.setFullYear(date.getFullYear() + direction);
            break;
        case 'month':
            date.setMonth(date.getMonth() + direction);
            break;
        case 'week':
            date.setDate(date.getDate() + (direction * 7));
            break;
        case 'day':
            date.setDate(date.getDate() + direction);
            break;
    }

    checkAndLoadCountryData();
}

/**
 * Vuelve al día de hoy en la vista de país
 */
export function goToCountryToday() {
    window.countryCurrentDate = new Date();
    checkAndLoadCountryData();
}

/**
 * Helper: Verifica si hay datos para el período y los carga si es necesario
 * Esta función es interna y se usa por las funciones de navegación
 */
async function checkAndLoadCountryData() {
    // Si no existe la función global, intentar llamarla desde el módulo de country
    if (typeof window.dashboard?.fetchCountryData === 'function') {
        // Simplemente re-renderizar con los datos actuales
        if (typeof window.renderCountryCalendarsByPeriod === 'function') {
            window.renderCountryCalendarsByPeriod();
        }
    }
}
