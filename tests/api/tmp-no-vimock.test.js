import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { releaseFreqData } from '../../js/data-store.js';
import { loadReleaseFreqData } from '../../js/api/release-frequency.js';

describe('x', ()=>{
  beforeEach(()=>{
    releaseFreqData.config = { buCode: 'RTN', buName: 'X', orgLevel:'2', orgName:'Y', years:['2025'] };
    releaseFreqData.months = [];
    releaseFreqData.releaseFrequencyV1 = null;
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ([{ date: '2025-08', pdtppy: { value: 70, headcount: 100, calendarDays: 31, releasesCount: 100 }, ytdPdtppy: { value: 70, headcount: 100, calendarDays: 31, releasesCount: 100 } }]),
      text: async () => '[]'
    });
  });
  it('loads', async ()=>{
    await loadReleaseFreqData();
    expect(releaseFreqData.months).toHaveLength(1);
  });
});
