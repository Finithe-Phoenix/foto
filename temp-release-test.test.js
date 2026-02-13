import { describe, it, expect } from 'vitest';
import { releaseFreqData } from './js/data-store.js';

describe('x', () => {
  it('y', () => {
    expect(releaseFreqData.months[0]?.month).toBe(undefined);
  });
});
