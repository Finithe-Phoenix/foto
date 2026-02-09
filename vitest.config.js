import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: './tests/setup.js',
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'json'],
            include: ['js/**/*.js'],
            exclude: ['js/main.js', 'tests/**', 'node_modules/**']
        },
        testTimeout: 10000
    }
});
