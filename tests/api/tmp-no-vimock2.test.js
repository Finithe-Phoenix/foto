import { releaseFreqData } from '../../js/data-store.js';
import { loadReleaseFreqV1Payload } from '../../js/api/release-frequency.js';

describe('x', () => {
  it('works', () => {
    releaseFreqData.months = [];
    const payload = [];
    const ok = loadReleaseFreqV1Payload(payload, { buCode:'RTN',years:['2025']});
    expect(ok).toBe(true);
    expect(releaseFreqData.months.length).toBe(0);
    expect(loadReleaseFreqV1Payload).toBeDefined();
  });
});
