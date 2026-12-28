/** @jest-environment node */
/** The printed manual: what is in it, and that nothing of it is lost. */
import { buildManual, picturesIn } from '../renderer/exports/manualDocument';
import { MANUAL } from '../renderer/manual/chapters';
import PICTURES, { type PictureName } from '../renderer/manual/pictures';

const pictures = Object.fromEntries(
  (Object.keys(PICTURES.en) as PictureName[]).map((name) => [
    name,
    `data:${name}`,
  ]),
);
const print = (scope: 'all' | 'chapter' | 'topic', language: 'en' | 'hr') =>
  buildManual({ scope, topicId: 'new-event', language, pictures }, 'pdf');
const count = (html: string, what: RegExp) => (html.match(what) ?? []).length;
const topics = MANUAL.flatMap((chapter) => chapter.topics);

it.each(['en', 'hr'] as const)(
  'has every step and picture (%s)',
  (language) => {
    const { html } = print('all', language);
    const steps = topics.flatMap(({ parts }) =>
      parts.flatMap((part) => part.steps ?? []),
    );
    expect(count(html, /<li><span class="num">/g)).toBe(steps.length);
    expect(count(html, /<img /g)).toBe(Object.keys(PICTURES.en).length);
    expect(count(html, /<h3>\d+\.\d+ /g)).toBe(topics.length);
    // Drawn, not left as they are written.
    expect(html.split('<body')[1]).not.toMatch(/\*\*|\[[A-Z]/);
  },
);

it('prints one chapter or one page, named after it', () => {
  const chapter = MANUAL.find((one) =>
    one.topics.some(({ id }) => id === 'new-event'),
  )!;
  expect(count(print('chapter', 'en').html, /class="topic"/g)).toBe(
    chapter.topics.length,
  );
  const topic = print('topic', 'hr');
  expect(count(topic.html, /class="topic"/g)).toBe(1);
  expect(topic.html).not.toContain('Sadržaj');
  expect(topic.fileBase).toBe(
    'IOM_Regatta_Manager_Priručnik_Napravi_natjecanje',
  );
  expect(picturesIn('topic', 'new-event')).toEqual(['new-event']);
});
