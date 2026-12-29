/** @jest-environment jsdom */
// A read that fails is always told: by the screen that asked, in its own
// words, or else by the query cache.
import '@testing-library/jest-dom';
import { act, render, screen } from '@testing-library/react';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { ToastContainer } from 'react-toastify';
import { createQueryClient } from '../renderer/api/queryClient';
import { useReportQueryError } from '../renderer/api/queries';

const TITLE = 'Something on this screen could not be read';

function Reader({ title }: { title: string | null }) {
  const query = useQuery({
    queryKey: ['a read'],
    queryFn: () => Promise.reject(new Error('Object has been destroyed')),
  });
  useReportQueryError(query, title);
  return null;
}

const show = async (title: string | null) => {
  const client = createQueryClient({ gcTime: 0 });
  render(
    <QueryClientProvider client={client}>
      <Reader title={title} />
      <ToastContainer />
    </QueryClientProvider>,
  );
  await act(() => jest.advanceTimersByTimeAsync(2500));
};

describe('a read that fails', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('that no screen mentions is told, in words of the app only', async () => {
    await show(null);
    expect(screen.getByText(TITLE)).toBeInTheDocument();
    expect(screen.getByText(/Report a problem \(code/)).toBeInTheDocument();
    expect(screen.queryByText(/destroyed/)).not.toBeInTheDocument();
  });

  it('that the screen told is not told twice', async () => {
    await show('Could not load clubs.');
    expect(screen.getByText('Could not load clubs.')).toBeInTheDocument();
    expect(screen.queryByText(TITLE)).not.toBeInTheDocument();
  });
});
