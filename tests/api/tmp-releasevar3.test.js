import { describe, it, expect, vi } from 'vitest';
vi.mock('../../js/network.js', () => ({
  fetchWithRetry: vi.fn(() => Promise.resolve({ ok: true, status: 200, json: async () => [] , text: async () => '[]' })),
  ConcurrencyQueue: class { async add(fn){ return fn(); } }
}));

import { releaseFreqData } from '../../js/data-store.js';
import { loadReleaseFreqV1Payload } from '../../js/api/release-frequency.js';

describe('parser repro', ()=>{
  it('uses releaseFreqData', ()=>{
    const cfg = releaseFreqData;
    expect(cfg).toBeDefined();
  });
});
