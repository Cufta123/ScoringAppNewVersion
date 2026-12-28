/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import FinishOrderList from '../renderer/components/scoring/FinishOrderList';

/**
 * On a slow laptop the boat is let go before the screen has drawn the line at
 * the last place of the mouse. She lands where the mouse was, all the same.
 */
const setUp = () => {
  const onMove = jest.fn();
  render(
    <FinishOrderList
      boatNumbers={['101', '102', '103']}
      penalties={{}}
      ties={new Set()}
      placeNumbers={{ 101: 1, 102: 2, 103: 3 }}
      boatByKey={new Map()}
      isInvalidSail={() => false}
      onMove={onMove}
      onToggleTie={jest.fn()}
      onRemove={jest.fn()}
    />,
  );
  const rows = screen.getAllByRole('listitem');
  rows.forEach((row, i) => {
    row.getBoundingClientRect = () => ({ top: i * 40, height: 40 });
  });
  return { onMove, rows };
};
const over = (row, clientY) =>
  fireEvent(
    row,
    new MouseEvent('dragover', { bubbles: true, cancelable: true, clientY }),
  );

it('let go before the screen has drawn anything of the drag', () => {
  const { onMove, rows } = setUp();
  act(() => {
    fireEvent.dragStart(rows[0]);
    over(rows[2], 110);
    fireEvent.drop(rows[2]);
  });
  expect(onMove).toHaveBeenCalledWith(0, 2);
});

it('let go while the screen still shows the line at the place before', () => {
  const { onMove, rows } = setUp();
  fireEvent.dragStart(rows[0]);
  over(rows[1], 70);
  act(() => {
    over(rows[2], 110);
    fireEvent.drop(rows[2]);
  });
  expect(onMove).toHaveBeenCalledWith(0, 2);
});

it('a drag given up moves nobody at the next drop', () => {
  const { onMove, rows } = setUp();
  fireEvent.dragStart(rows[0]);
  over(rows[2], 110);
  fireEvent.dragEnd(rows[0]);
  fireEvent.drop(rows[2]);
  expect(onMove).not.toHaveBeenCalled();
});
