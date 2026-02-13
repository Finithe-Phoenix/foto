/**
 * Vitest Setup File
 * Configura mocks globales para testing
 */

import { vi } from 'vitest';

// ═══════════════════════════════════════════════════════════════
// MOCKS GLOBALES
// ═══════════════════════════════════════════════════════════════

// Mock de fetch (API calls)
global.fetch = vi.fn();

// Mock de localStorage
const localStorageMock = {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
    length: 0,
    key: vi.fn()
};
global.localStorage = localStorageMock;

// Mock de sessionStorage
const sessionStorageMock = {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
    length: 0,
    key: vi.fn()
};
global.sessionStorage = sessionStorageMock;

// Mock de IndexedDB (básico)
global.indexedDB = {
    open: vi.fn().mockReturnValue({
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
        result: null
    }),
    deleteDatabase: vi.fn()
};

// Mock de console (opcional, para tests limpios)
// Descomenta si quieres silenciar los console.log en tests
// global.console = {
//     ...console,
//     log: vi.fn(),
//     warn: vi.fn(),
//     error: vi.fn(),
// };

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

/**
 * Limpia todos los mocks después de cada test
 */
export function cleanupMocks() {
    vi.clearAllMocks();
    if (global.fetch && typeof global.fetch.mockReset === 'function') {
        global.fetch.mockReset();
    }
    localStorageMock.getItem.mockClear();
    localStorageMock.setItem.mockClear();
    localStorageMock.removeItem.mockClear();
    localStorageMock.clear.mockClear();
}

/**
 * Mock exitoso de fetch
 */
export function mockFetchSuccess(data) {
    global.fetch.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => data,
        text: async () => JSON.stringify(data)
    });
}

/**
 * Mock fallido de fetch
 */
export function mockFetchError(status = 500, message = 'Error') {
    global.fetch.mockResolvedValueOnce({
        ok: false,
        status,
        statusText: message,
        json: async () => { throw new Error(message); }
    });
}

/**
 * Mock de fetch con 404
 */
export function mockFetch404() {
    mockFetchError(404, 'Not Found');
}

console.log('[Setup] ✓ Vitest mocks configurados');
