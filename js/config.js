// ═══════════════════════════════════════════════════════════════
// CONFIGURACIÓN CENTRALIZADA DEL DASHBOARD
// ═══════════════════════════════════════════════════════════════

// ⚠️ PEGA TU TOKEN AQUÍ (entre las comillas):
export const HEET_API_TOKEN = 'PEGA_TU_TOKEN_AQUI';

// ⚠️ AUTHORIZATION HEADER PARA HEET (sin "Bearer" si usas usuario, ej: "DanielGonzalez"):
// Este valor se envía en el header: authorization
export const HEET_API_AUTHORIZATION = 'PEGA_TU_AUTORIZACION_AQUI';

// Nombre de aplicación para HEET API (no cambiar)
export const HEET_APP_NAME = 'api-docs';

// ═══════════════════════════════════════════════════════════════
// OPTIMIZACIÓN: Sistema de Cache con IndexedDB (5 min TTL)
// ═══════════════════════════════════════════════════════════════
export const CACHE_CONFIG = {
    DB_NAME: 'CopilotDashboardCache',
    DB_VERSION: 1,
    STORE_NAME: 'apiCache',
    TTL_MS: 5 * 60 * 1000 // 5 minutos
};

// ═══════════════════════════════════════════════════════════════
// OPTIMIZACIÓN: Sistema de Reintentos con Exponential Backoff
// ═══════════════════════════════════════════════════════════════
export const RETRY_CONFIG = {
    MAX_RETRIES: 3,
    BASE_DELAY_MS: 1000,
    MAX_DELAY_MS: 10000
};

// ═══════════════════════════════════════════════════════════════
// OPTIMIZACIÓN: Cola de Concurrencia Limitada
// ═══════════════════════════════════════════════════════════════
export const CONCURRENCY_CONFIG = {
    MAX_CONCURRENT_USERS: 15,
    COMMITS_BATCH_SIZE: 50
};

// ═══════════════════════════════════════════════════════════════
// API BASE URLS
// ═══════════════════════════════════════════════════════════════
// HEET API Base URL
export const HEET_API_BASE = 'https://api.heet.uk.hsbc/api';

// Copilot API Base URL
export const COPILOT_API_BASE = 'https://api.heet.uk.hsbc/api/code-assistants/copilot/v1';
