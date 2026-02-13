import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: './tests/setup.js',
        include: ['tests/**/*.test.js'],
        exclude: [
            'js/main.js',
            'tests/**/tmp-*',
            'tests/api/tmp-*',
            'tmp-*',
            'temp-*.test.js',
            'tmp-*.test.js',
            'tmp/**'
        ],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'json', 'json-summary'],
            include: ['js/**/*.js'],
            exclude: ['js/main.js', 'tests/**', 'node_modules/**']
        },
        testTimeout: 10000
    }
});
