import { describe, it, expect, vi } from 'vitest';
import { releaseFreqData } from '../../js/data-store.js';
import { loadReleaseFreqV1Payload } from '../../js/api/release-frequency.js';

describe('parser repro', ()=>{
  it('uses releaseFreqData', ()=>{
    const cfg = releaseFreqData;
    expect(cfg).toBeDefined();
  });
});
