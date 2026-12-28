import { describe, expect, it } from 'vitest';
import { computeCoverage } from '../../src/core/coverage';
import { measureProbe } from '../../src/core/measure';
import { EXAMPLES, SHRINK } from '../../src/ui/examples';
import { findingOf, legendShares, percent } from '../../src/ui/wording';
import { project } from './helpers';

describe('the start page', () => {
  it('shows the numbers that the planner works out', () => {
    for (const { plan, seenWell, about } of EXAMPLES) {
      expect(percent(computeCoverage(plan).good), plan.name).toBe(seenWell);
      expect(about).toContain(`${plan.cameras.length} camera`);
    }
    const found = measureProbe(EXAMPLES[0].plan, null)!;
    expect(Math.round(found.cameraPixels)).toBe(SHRINK.recorded);
    expect(Math.floor(found.modelPixels)).toBe(SHRINK.received);
  });
});

describe('legendShares', () => {
  it('adds up to 100 after rounding', () => {
    // Rounded one by one these are 33, 33 and 33.
    expect(legendShares({ good: 1 / 3, small: 1 / 3 })).toEqual({
      good: '33%',
      small: '33%',
      unseen: '34%',
    });
  });

  it('never calls a little nothing, or nearly all everything', () => {
    expect(legendShares({ good: 0.996, small: 0.004 })).toEqual({
      good: '99%',
      small: '<1%',
      unseen: '0%',
    });
    expect(legendShares({ good: 0.997, small: 0 }).unseen).toBe('<1%');
  });
});

describe('findingOf', () => {
  const coverage = { patches: [], counted: 10, good: 0.5, small: 0 };

  it('says why there is no number', () => {
    expect(findingOf(project({ cameras: [] }), coverage).share).toBeNull();
    expect(findingOf(project(), null).share).toBeNull();
    expect(findingOf(project(), { ...coverage, counted: 0 }).share).toBeNull();
  });

  it('names what is counted', () => {
    expect(findingOf(project(), coverage)).toEqual({
      share: '50%',
      meaning: 'of this site shows people large enough for the model',
    });
    const zones = [{ id: 'z', name: 'Z', x: 0, y: 0, width: 2, depth: 2 }];
    expect(findingOf(project({ zones }), coverage).meaning).toContain('the marked areas');
  });
});
