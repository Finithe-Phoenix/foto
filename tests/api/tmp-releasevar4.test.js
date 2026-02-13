import { describe, it, expect, vi } from 'vitest';
vi.mock('../../js/network.js', () => ({
  fetchWithRetry: vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => [],
    text: async () => '[]'
  })),
  ConcurrencyQueue: class { async add(fn){ return fn(); } }
}));
import { releaseFreqData as rfData } from '../../js/data-store.js';

describe('parser repro', ()=>{
  it('uses alias', ()=>{
    const cfg = rfData;
    expect(cfg).toBeDefined();
  });
});
