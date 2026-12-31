import type { FrameInputRow } from '../frame';
import { deriveRiskState, withDraftCheckIn } from '../risk';
import { rulebook } from '../rulebook';
import { emptyCheckIn } from '../../types/models';
import { addDays } from '../../utils/dates';

const START = '2026-01-01';

function rows(
  severities: (number | null)[],
  extra: Record<string, unknown> = {},
): FrameInputRow[] {
  return severities.map((severity, index) => ({
    date: addDays(START, index),
    severity,
    ...extra,
  })) as FrameInputRow[];
}

describe('deriveRiskState', () => {
  it('scores from the first check-in and says how many days it has', () => {
    const state = deriveRiskState(rows([1, 2, 3, 4, 5]), rulebook);
    expect(state.status).toBe('ready');
    if (state.status === 'ready') expect(state.days).toBe(5);
  });

  it('gives a score on day 1, leaving out the rules that need more days', () => {
    const state = deriveRiskState(rows([4], { stress: 9, itch: 8 }), rulebook);
    expect(state.status).toBe('ready');
    if (state.status === 'ready') {
      expect(state.days).toBe(1);
      const ids = state.rules.map((r) => r.id);
      expect(ids).toContain('itch');
      expect(ids).not.toContain('stress');
      expect(ids).not.toContain('skin_climbing');
    }
  });

  it("doesn't count weather-only days before the first check-in as missing", () => {
    const weather: FrameInputRow[] = Array.from({ length: 14 }, (_, i) => ({
      date: addDays(START, i),
      temp_mean_c: 5,
    }));
    const first: FrameInputRow = { date: addDays(START, 14), severity: 3, temp_mean_c: 5 };
    expect(deriveRiskState([...weather, first], rulebook).status).toBe('ready');
  });

  it("doesn't count today as missing before it's logged", () => {
    const yesterday: FrameInputRow = { date: START, severity: 3 };
    const today: FrameInputRow = { date: addDays(START, 1), severity: null, temp_mean_c: 5 };
    expect(deriveRiskState([yesterday, today], rulebook).status).toBe('ready');
  });

  it('is ready once there are 14 logged days and a full recent window', () => {
    const state = deriveRiskState(rows(new Array(20).fill(4)), rulebook);
    expect(state.status).toBe('ready');
    if (state.status === 'ready') {
      expect(state.score).toBeGreaterThanOrEqual(0);
      expect(state.date).toBe(addDays(START, 19));
    }
  });

  it('refuses to score when over 40% of the recent fortnight is missing', () => {
    const logged = rows(new Array(20).fill(4));
    const gap: FrameInputRow[] = [{ date: addDays(START, 29), severity: null }];
    const state = deriveRiskState([...logged, ...gap], rulebook);
    expect(state.status).toBe('sparse');
  });

  it('counts only real check-ins as days, not filled gaps', () => {
    const withGaps = rows([1, 2, null, 4, null, 6, 7, null, 9, 10]);
    const state = deriveRiskState(withGaps, rulebook);
    expect(state.status).toBe('ready');
    if (state.status === 'ready') expect(state.days).toBe(7);
  });

  it('returns empty, not a crash, for no data at all', () => {
    expect(deriveRiskState([], rulebook).status).toBe('empty');
  });
});

describe('withDraftCheckIn', () => {
  it('splices a draft in without mutating the original rows', () => {
    const original = rows([1, 2, 3]);
    const snapshot = JSON.stringify(original);
    const draft = { ...emptyCheckIn(addDays(START, 3)), severity: 9, stress: 8 };

    const merged = withDraftCheckIn(original, draft);

    expect(JSON.stringify(original)).toBe(snapshot);
    expect(merged).toHaveLength(4);
    expect(merged[3].severity).toBe(9);
    expect(merged[3].stress).toBe(8);
  });

  it('overwrites an existing day rather than duplicating it', () => {
    const original = rows([1, 2, 3]);
    const draft = { ...emptyCheckIn(addDays(START, 1)), severity: 7 };

    const merged = withDraftCheckIn(original, draft);

    expect(merged).toHaveLength(3);
    expect(merged[1].severity).toBe(7);
  });

  it('changes the score the preview would show', () => {
    const base = rows(new Array(20).fill(2));
    const before = deriveRiskState(base, rulebook);
    const draft = { ...emptyCheckIn(addDays(START, 19)), severity: 10 };
    const after = deriveRiskState(withDraftCheckIn(base, draft), rulebook);

    expect(before.status).toBe('ready');
    expect(after.status).toBe('ready');
    if (before.status === 'ready' && after.status === 'ready') {
      expect(after.score).toBeGreaterThan(before.score);
    }
  });
});
