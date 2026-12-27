/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import useEventSettings from '../renderer/hooks/useEventSettings';
import { toDiscardProfile } from '../shared/discardProfile';
import type { EventRow } from '../renderer/types';

const LEGACY = JSON.stringify({
  firstDiscardAt: 5,
  secondDiscardAt: 9,
  additionalEvery: 6,
});

const load = () => {
  const { result } = renderHook(() => useEventSettings());
  act(() => {
    result.current.loadFrom({
      shrs_discard_profile_qualifying: LEGACY,
      shrs_discard_profile_final: 'standard',
    } as EventRow);
  });
  return result;
};

describe('an older first / second / every discard profile', () => {
  it('saved again untouched stays what it was', () => {
    const [, qualifying] = load().current.toEventFields();
    expect(toDiscardProfile(qualifying)).toEqual({
      kind: 'custom',
      first: 5,
      second: 9,
      every: 6,
    });
  });

  it('becomes the typed list once the list is changed', () => {
    const settings = load();
    act(() => settings.current.qualifying.setInput('5,9'));
    const [, qualifying] = settings.current.toEventFields();
    expect(toDiscardProfile(qualifying)).toEqual({
      kind: 'thresholds',
      at: [5, 9],
    });
  });
});
