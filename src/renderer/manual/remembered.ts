/** The topic last read, so the manual opens where it was closed. */
import { MANUAL, type ManualChapter, type ManualScreen } from './chapters';

export interface TopicPlace {
  chapter: ManualChapter;
  topic: ManualChapter['topics'][number];
}

/** Every topic, in the order of the manual. */
export const ALL_TOPICS: TopicPlace[] = MANUAL.flatMap((chapter) =>
  chapter.topics.map((topic) => ({ chapter, topic })),
);

let last: { screen: ManualScreen; topicId: string } | null = null;

export const rememberTopic = (screen: ManualScreen, topicId: string): void => {
  last = { screen, topicId };
};

/**
 * Where the manual opens on this screen: at the topic read last while the user
 * is still on the same one (closed to press what it said, opened to read on),
 * else at the screen's chapter.
 */
export const topicFor = (screen: ManualScreen): string =>
  last?.screen === screen
    ? last.topicId
    : (MANUAL.find((chapter) => chapter.screen === screen) ?? MANUAL[0])
        .topics[0].id;
