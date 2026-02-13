import { releaseFreqData } from '../../js/data-store.js';
vi.mock('../../js/network.js', () => ({
  fetchWithRetry: vi.fn(async () => ({ ok: true, status: 200, json: async () => [], text: async () => '[]' })),
  ConcurrencyQueue: class { async add(fn){ return fn(); } }
}));

describe('x', ()=>{
  it('y', ()=>{ expect(releaseFreqData).toBeDefined(); });
});
