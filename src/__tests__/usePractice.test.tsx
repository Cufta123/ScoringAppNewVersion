/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import usePractice from '../renderer/tutorial/usePractice';
import type { TutorialStep } from '../renderer/tutorial/steps';

jest.mock('../renderer/api/queries', () => {
  const nothing = (key: string) => () => ({
    queryKey: [key],
    queryFn: () => [],
  });
  return {
    queries: {
      events: nothing('events'),
      entries: nothing('entries'),
      heats: nothing('heats'),
      eventStatus: nothing('eventStatus'),
      history: nothing('history'),
    },
  };
});

const words = { en: '', hr: '' };
const step = (id: string, isDone?: () => boolean): TutorialStep => ({
  id,
  title: words,
  text: words,
  isDone,
});

it('goes on by one step, however late the next one is drawn', () => {
  jest.useFakeTimers();
  let isDone = false;
  const steps = [
    step('first', () => isDone),
    ...['second', 'third', 'fourth'].map((id) => step(id)),
  ];
  const { result, unmount } = renderHook(() => usePractice(1, steps), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>{children}</MemoryRouter>
      </QueryClientProvider>
    ),
  });
  expect(result.current.number).toBe(1);
  // Nothing is drawn until all of these looks are over.
  act(() => {
    isDone = true;
    jest.advanceTimersByTime(1000);
  });
  expect(result.current.number).toBe(2);
  unmount();
  jest.useRealTimers();
});
