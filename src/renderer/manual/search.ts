import type { InBoth } from '../guide/inBoth';
import type { AppLanguage } from '../../shared/i18n/language';
import withScreenNames from '../guide/names';
import type { ManualTopic } from './chapters';
import { ALL_TOPICS, type TopicPlace } from './remembered';

/** "Žiri" and "ziri" are the same word to whoever looks for it. */
const plain = (text: string): string =>
  text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[[\]*]/g, '');

const bodyOf = (topic: ManualTopic): InBoth[] => [
  ...(topic.intro ? [topic.intro] : []),
  ...topic.parts.flatMap((part) => part.steps ?? []),
  ...(topic.notes ?? []),
];

/**
 * The topics with every word looked for, those with them in the title first.
 */
export default function findTopics(
  looked: string,
  language: AppLanguage,
  codes: string,
): TopicPlace[] {
  const words = plain(looked).split(/\s+/).filter(Boolean);
  const hasAll = (text: string) => {
    const where = plain(withScreenNames(text));
    return words.every((word) => where.includes(word));
  };
  const inTitle = ALL_TOPICS.filter(({ topic }) =>
    hasAll(topic.title[language]),
  );
  const inText = ALL_TOPICS.filter(
    (place) =>
      !inTitle.includes(place) &&
      hasAll(
        [
          place.topic.title[language],
          ...bodyOf(place.topic).map((text) => text[language]),
          place.topic.hasCodes ? codes : '',
        ].join(' '),
      ),
  );
  return [...inTitle, ...inText];
}
