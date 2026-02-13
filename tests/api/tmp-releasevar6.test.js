import { describe, it, expect, vi } from 'vitest';
import { releaseFreqData } from '../../js/data-store.js';
vi.mock('../../js/network.js', () => ({
  fetchWithRetry: vi.fn(async () => ({ ok: true, status: 200, json: async () => [], text: async () => '[]' })),
  ConcurrencyQueue: class { async add(fn){ return fn(); } }
}));

describe('parser repro', ()=>{
  it('x', ()=>{ const a = 1; expect(a).toBe(1);});
});
