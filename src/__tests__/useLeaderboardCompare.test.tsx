/** @jest-environment jsdom */
import { act, renderHook, waitFor } from './helpers/renderWithQuery';
import useLeaderboardCompare from '../renderer/hooks/useLeaderboardCompare';
import { heatRaceDB } from '../renderer/api/db';
import type { LeaderboardEntry } from '../renderer/types';

jest.mock('../renderer/api/db', () => ({
  heatRaceDB: { explainTieBreak: jest.fn() },
}));

const boats = [1, 2, 3].map(
  (id) =>
    ({
      boat_id: id,
      name: `Boat ${id}`,
      surname: '',
      place: id,
      total_points_event: id * 10,
      races: [],
    }) as unknown as LeaderboardEntry,
);
const answer = { tied: false, totalA: 10, totalB: 20, steps: [] };
const explain = heatRaceDB.explainTieBreak as jest.Mock;

describe('useLeaderboardCompare', () => {
  it('does not show the last pair when the next cannot be compared', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    explain.mockResolvedValueOnce(answer);
    const { result } = renderHook(() =>
      useLeaderboardCompare(1, false, [], boats),
    );
    act(() => result.current.setSelectedBoatIds([1, 2]));
    await waitFor(() =>
      expect(result.current.compareInfo?.boatB.boat_id).toBe(2),
    );

    explain.mockRejectedValueOnce(new Error('disk I/O error'));
    act(() => result.current.setSelectedBoatIds([1, 3]));
    await waitFor(() => expect(explain).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.compareInfo).toBeNull());
  });
});
