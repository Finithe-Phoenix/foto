import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cleanupMocks } from './tests/setup.js';
vi.mock('./js/network.js', () => ({
    fetchWithRetry: vi.fn((...args) => global.fetch(...args)),
    ConcurrencyQueue: class { async add(fn) { return fn(); } }
}));
import { releaseFreqData } from './js/data-store.js';

describe('x', () => { beforeEach(() => { cleanupMocks(); releaseFreqData.months = []; });
  it('y', () => {
     const payload = [{date:'2025-08',pdtppy:{value:72,headcount:1,calendarDays:31,releasesCount:1}, ytdPdtppy:{value:1, headcount:1, calendarDays:31, releasesCount:1}}];
     expect(releaseFreqData.months).toEqual([]);
  });
});
