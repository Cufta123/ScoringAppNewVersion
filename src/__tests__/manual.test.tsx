/** @jest-environment jsdom */
/** The user manual: its words, its pictures, and finding one's way in it. */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import fs from 'fs';
import path from 'path';
import { APP_LANGUAGES, setAppLanguage } from '../shared/i18n/language';
import ManualDialog from '../renderer/manual/ManualDialog';
import { MANUAL, type ManualTopic } from '../renderer/manual/chapters';
import PICTURES from '../renderer/manual/pictures';
import { ALL_TOPICS } from '../renderer/manual/remembered';
import findTopics from '../renderer/manual/search';
import { buttonsIn, isOnAScreen } from './helpers/screenWords';

const textsOf = (topic: ManualTopic) => [
  topic.title,
  ...(topic.intro ? [topic.intro] : []),
  ...topic.parts.flatMap((part) => part.steps ?? []),
  ...(topic.notes ?? []),
];
const topics = ALL_TOPICS.map(({ topic }) => [topic.id, topic] as const);

describe('what the manual says', () => {
  it.each(topics)('"%s" names real buttons, the same in both', (_id, topic) => {
    textsOf(topic).forEach(({ en, hr }) => {
      expect(new Set(buttonsIn(hr))).toEqual(new Set(buttonsIn(en)));
      expect(buttonsIn(en).filter((name) => !isOnAScreen(name))).toEqual([]);
    });
  });

  it.each(topics)(
    'the numbers on the pictures of "%s" are its steps',
    (_id, topic) => {
      let before = 0;
      topic.parts.forEach(({ steps = [], picture }) => {
        const last = before + steps.length;
        if (picture) {
          APP_LANGUAGES.forEach(({ id }) => {
            const marked = PICTURES[id][picture].marks.map(({ step }) => step);
            expect(marked.length).toBeGreaterThan(0);
            expect(Math.min(...marked)).toBeGreaterThan(before);
            expect(Math.max(...marked)).toBeLessThanOrEqual(last);
          });
        }
        before = last;
      });
    },
  );

  it.each(APP_LANGUAGES)('has each picture used once, in $label', ({ id }) => {
    const used = ALL_TOPICS.flatMap(({ topic }) =>
      topic.parts.flatMap(({ picture }) => picture ?? []),
    );
    expect([...used].sort()).toEqual(Object.keys(PICTURES[id]).sort());
    const folder = path.join(__dirname, '../renderer/manual/pictures', id);
    expect(fs.readdirSync(folder).sort()).toEqual(
      used.map((name) => `${name}.webp`).sort(),
    );
    // Whole: a file git took for text loses bytes, and its length says so.
    used.forEach((name) => {
      const file = fs.readFileSync(path.join(folder, `${name}.webp`));
      expect([name, file.readUInt32LE(4) + 8]).toEqual([name, file.length]);
    });
  });

  it('has no two topics of one name', () => {
    expect(new Set(topics.map(([id]) => id)).size).toBe(topics.length);
  });
});

describe('looking something up', () => {
  const find = (looked: string, language: 'en' | 'hr' = 'en') =>
    findTopics(looked, language, 'BFD Black-flag').map(({ topic }) => topic.id);

  it('puts the topics with the word in the title first', () => {
    expect(find('print')[0]).toBe('starting-list');
    expect(find('dnf')).toEqual(
      expect.arrayContaining(['codes', 'score-race', 'correct-result']),
    );
  });
  it('does not mind missing accents, capitals or the order of words', () => {
    expect(find('ZIRI', 'hr')).toContain('redress');
    expect(find('stick usb', 'hr')).toContain('usb');
    expect(find('rijec koje nema', 'hr')).toEqual([]);
  });
  it('finds a code only by the list under it', () => {
    expect(find('black-flag')).toEqual(['codes']);
  });
});

describe('the dialog', () => {
  beforeEach(() => setAppLanguage('en'));
  const open = (screenName: 'events' | 'entries' | 'scoring' | 'leaderboard') =>
    render(<ManualDialog screen={screenName} onClose={jest.fn()} />);
  const contents = () => screen.getByRole('navigation', { name: 'Contents' });
  const title = () =>
    within(screen.getByRole('article')).getByRole('heading', { level: 4 });

  it('opens at the chapter of the screen, and again where it was closed', () => {
    const { unmount } = open('scoring');
    expect(title()).toHaveTextContent('Make the heats');
    fireEvent.click(within(contents()).getByText('Enter a race'));
    expect(title()).toHaveTextContent('Enter a race');
    expect(title()).toHaveFocus();
    unmount();

    const again = open('scoring');
    expect(title()).toHaveTextContent('Enter a race');
    again.unmount();
    open('leaderboard');
    expect(title()).toHaveTextContent('Where do these points come from?');
  });

  it('is read from the first topic to the last with Next', () => {
    open('events');
    ALL_TOPICS.forEach(({ topic }, index) => {
      expect(title()).toHaveTextContent(topic.title.en);
      const next = screen.queryByRole('button', { name: /^Next/ });
      if (index === ALL_TOPICS.length - 1) expect(next).toBeNull();
      else fireEvent.click(next!);
    });
  });

  it('is in Croatian as well, and Enter opens the first thing found', () => {
    open('entries');
    fireEvent.click(screen.getByRole('button', { name: 'Hrvatski' }));
    expect(title()).toHaveTextContent(MANUAL[1].topics[0].title.hr);
    const box = screen.getByRole('searchbox', { name: 'Traži' });
    fireEvent.change(box, { target: { value: 'crna zastava' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(title()).toHaveTextContent('Oznake: DNF, OCS, DSQ…');
    expect(screen.getByText('BFD')).toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'xyz' } });
    expect(screen.getByText(/Nema ničega/)).toBeInTheDocument();
  });
});
