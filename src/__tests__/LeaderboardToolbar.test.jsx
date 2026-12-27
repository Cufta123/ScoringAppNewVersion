/** @jest-environment jsdom */

import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import LeaderboardToolbar from '../renderer/components/leaderboard/LeaderboardToolbar';

const toolbar = (props) => {
  const actions = {
    onToggleEdit: jest.fn(),
    onEditQualifying: jest.fn(),
    onSave: jest.fn(),
    onToggleCompare: jest.fn(),
    onExport: jest.fn(),
  };
  render(
    <LeaderboardToolbar
      finalSeriesStarted={false}
      editMode={false}
      compareMode={false}
      {...actions}
      {...props}
    />,
  );
  return actions;
};

describe('LeaderboardToolbar', () => {
  it('has one edit button until the Final Series starts', () => {
    const { onToggleEdit } = toolbar();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Results' }));
    expect(onToggleEdit).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole('button', { name: 'Edit Qualifying' }),
    ).toBeNull();
  });

  // A protest about the last qualifying race is often decided after the split.
  it('can still correct the qualifying results, also before a final race', () => {
    const { onEditQualifying } = toolbar({
      finalSeriesStarted: true,
      editDisabled: true,
    });
    expect(screen.getByRole('button', { name: 'Edit Final' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Qualifying' }));
    expect(onEditQualifying).toHaveBeenCalledTimes(1);
  });
});
