import fs from 'node:fs';
import path from 'node:path';

const COVERAGE_SUMMARY_PATH = path.resolve('coverage', 'coverage-summary.json');
const REQUIRED_FILES = [
    'js/api/release-frequency.js',
    'js/api/release-frequency-adapter.js'
];

const THRESHOLDS = {
    lines: 70,
    statements: 70,
    functions: 80,
    branches: 55
};

function normalizePath(value) {
    return String(value || '').replace(/\\/g, '/').toLowerCase();
}

function findCoverageEntry(summary, filePath) {
    const expected = normalizePath(filePath);
    const keys = Object.keys(summary || {});
    const foundKey = keys.find((key) => normalizePath(key).endsWith(expected));
    return foundKey ? { key: foundKey, metrics: summary[foundKey] } : null;
}

function assertCoverageMetrics(filePath, metrics) {
    const pct = {
        lines: Number(metrics?.lines?.pct ?? 0),
        statements: Number(metrics?.statements?.pct ?? 0),
        functions: Number(metrics?.functions?.pct ?? 0),
        branches: Number(metrics?.branches?.pct ?? 0)
    };

    const failures = Object.entries(THRESHOLDS)
        .filter(([name, threshold]) => pct[name] < threshold)
        .map(([name, threshold]) => `${name}: ${pct[name].toFixed(2)} < ${threshold}`);

    if (failures.length > 0) {
        throw new Error(`Coverage threshold failed for ${filePath} -> ${failures.join(', ')}`);
    }

    return pct;
}

function main() {
    if (!fs.existsSync(COVERAGE_SUMMARY_PATH)) {
        throw new Error(`Coverage summary not found at ${COVERAGE_SUMMARY_PATH}`);
    }

    const raw = fs.readFileSync(COVERAGE_SUMMARY_PATH, 'utf8');
    const summary = JSON.parse(raw);

    const rows = REQUIRED_FILES.map((filePath) => {
        const entry = findCoverageEntry(summary, filePath);
        if (!entry) {
            throw new Error(`Coverage entry not found for ${filePath}`);
        }
        const pct = assertCoverageMetrics(filePath, entry.metrics);
        return { filePath, pct };
    });

    for (const row of rows) {
        console.log(
            `[RF Coverage] ${row.filePath} | ` +
            `lines=${row.pct.lines.toFixed(2)} ` +
            `statements=${row.pct.statements.toFixed(2)} ` +
            `functions=${row.pct.functions.toFixed(2)} ` +
            `branches=${row.pct.branches.toFixed(2)}`
        );
    }
}

main();
