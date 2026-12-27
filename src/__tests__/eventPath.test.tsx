import { createMemoryRouter, matchRoutes } from 'react-router-dom';
import eventPath from '../renderer/utils/eventPath';

const ROUTES = [
  { path: '/event/:name' },
  { path: '/event/:eventName/heat-race' },
  { path: '/event/:eventName/leaderboard' },
];

describe('eventPath', () => {
  it.each([
    'Kup',
    'Zimski kup 2026/27',
    'Kup #3',
    'Tko?',
    '100% IOM',
    'Čđ %41',
  ])('leads to the screens of "%s"', async (name) => {
    const router = createMemoryRouter(ROUTES);
    const open = async (path: string) => {
      await router.navigate(path);
      const match = matchRoutes(ROUTES, router.state.location)?.at(-1);
      return [match?.route.path, Object.values(match?.params ?? {})[0]];
    };
    expect(await open(eventPath(name))).toEqual(['/event/:name', name]);
    expect(await open(eventPath(name, 'heat-race'))).toEqual([
      '/event/:eventName/heat-race',
      name,
    ]);
    expect(await open(eventPath(name, 'leaderboard'))).toEqual([
      '/event/:eventName/leaderboard',
      name,
    ]);
  });
});
