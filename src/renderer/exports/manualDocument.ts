/**
 * The user manual on paper: one topic, one chapter or all of it. The same
 * words, pictures and numbers as in the window (renderer/manual). Topics are
 * numbered (2.3), because a printed list of contents has no links and
 * Chromium cannot print the page a topic is on.
 */
import type { AppLanguage } from '../../shared/i18n/language';
import { MANUAL, type ManualTopic } from '../manual/chapters';
import CODE_WORDS from '../manual/codes';
import PICTURES, { type PictureName } from '../manual/pictures';
import { workingCode } from '../constants/penaltyLabels';
import escapeHtml from '../utils/escapeHtml';
import { contentWidthMm, safeFileName, wrapDocument } from './documentShell';
import { GUIDE_CSS, stepHtml } from './guideMarkup';
import { stringsFor } from './i18n';
import type { BuiltDocument, HtmlTarget } from './types';

const APP = 'IOM Regatta Manager';

const SAYS = {
  en: { title: 'User manual', contents: 'Contents', notes: 'Good to know' },
  hr: { title: 'Priručnik', contents: 'Sadržaj', notes: 'Dobro je znati' },
};

/** What is printed: everything, or what this topic is or belongs to. */
export type ManualScope = 'all' | 'chapter' | 'topic';

/** The pictures as data, since the document may load nothing from outside. */
export type PictureData = Partial<Record<PictureName, string>>;

interface NumberedTopic {
  number: string;
  topic: ManualTopic;
}
interface NumberedChapter {
  number: number;
  title: string;
  topics: NumberedTopic[];
}

const chaptersOf = (
  scope: ManualScope,
  topicId: string,
  language: AppLanguage,
): NumberedChapter[] =>
  MANUAL.map((chapter, index) => ({
    number: index + 1,
    title: chapter.title[language],
    topics: chapter.topics.map((topic, at) => ({
      number: `${index + 1}.${at + 1}`,
      topic,
    })),
  }))
    .filter(
      ({ topics }) =>
        scope === 'all' || topics.some(({ topic }) => topic.id === topicId),
    )
    .map((chapter) =>
      scope === 'topic'
        ? {
            ...chapter,
            topics: chapter.topics.filter(({ topic }) => topic.id === topicId),
          }
        : chapter,
    );

/** The pictures a print needs. */
export const picturesIn = (
  scope: ManualScope,
  topicId: string,
): PictureName[] =>
  chaptersOf(scope, topicId, 'en').flatMap(({ topics }) =>
    topics.flatMap(({ topic }) =>
      topic.parts.flatMap(({ picture }) => picture ?? []),
    ),
  );

/** Room for the frames and numbers that stand out over the picture's edge. */
const PICTURE_MM = { width: contentWidthMm('portrait') - 8, height: 95 };
/** Smaller than on the screen: paper is read from closer. */
const MM_PER_PX = 0.19;

const pictureHtml = (
  name: PictureName,
  language: AppLanguage,
  data: PictureData,
): string => {
  const { width, height, marks } = PICTURES[language][name];
  const src = data[name];
  if (!src) return '';
  const wide = Math.min(
    PICTURE_MM.width,
    width * MM_PER_PX,
    (PICTURE_MM.height * width) / height,
  );
  const frames = marks.map(
    (mark) =>
      `<span class="mark" style="left:${mark.left}%;top:${mark.top}%;width:${mark.width}%;height:${mark.height}%"><span class="num">${mark.step}</span></span>`,
  );
  return `<div class="picture" style="width:${wide.toFixed(1)}mm"><img src="${src}" alt="">${frames.join('')}</div>`;
};

const topicHtml = (
  { number, topic }: NumberedTopic,
  language: AppLanguage,
  data: PictureData,
): string => {
  let step = 0;
  const parts = topic.parts.map((part) => {
    const steps = (part.steps ?? []).map((text) => {
      step += 1;
      return `<li><span class="num">${step}</span><span>${stepHtml(text[language])}</span></li>`;
    });
    // Steps and the picture they are on: together on one page.
    return `<div class="part"><ol>${steps.join('\n')}</ol>
${part.picture ? pictureHtml(part.picture, language, data) : ''}</div>`;
  });
  const notes = topic.notes
    ? `<div class="${topic.parts.length > 0 ? 'notes' : 'plain'}">${
        topic.parts.length > 0 ? `<h4>${SAYS[language].notes}</h4>` : ''
      }<ul>${topic.notes
        .map((note) => `<li>${stepHtml(note[language])}</li>`)
        .join('\n')}</ul></div>`
    : '';
  const codes = topic.hasCodes
    ? `<dl>${CODE_WORDS.map(
        ({ code, says }) =>
          `<div><dt>${escapeHtml(workingCode(code))}</dt><dd>${escapeHtml(says[language])}</dd></div>`,
      ).join('\n')}</dl>`
    : '';
  return `<section class="topic">
<h3>${number} ${escapeHtml(topic.title[language])}</h3>
${topic.intro ? `<p class="intro">${stepHtml(topic.intro[language])}</p>` : ''}
${parts.join('\n')}
${notes}
${codes}
</section>`;
};

const CSS = `
${GUIDE_CSS}
body { font-size: 10.5pt; line-height: 1.45; }
.contents h2 { margin: 6mm 0 2mm; font-size: 14pt; color: var(--navy); }
.contents-list { columns: 2; column-gap: 10mm; }
.contents-list section { break-inside: avoid; margin-bottom: 4mm; }
.contents-list h3 { font-size: 11pt; color: var(--navy); }
.contents-list p { padding-left: 4mm; }
.chapter + .chapter, .contents + .chapter { break-before: page; }
.chapter > h2 {
  margin: 5mm 0 4mm;
  padding-bottom: 1.5mm;
  border-bottom: 0.5mm solid var(--navy);
  font-size: 17pt;
  color: var(--navy);
  break-after: avoid;
}
.topic { margin-bottom: 8mm; }
.topic h3 { margin-bottom: 2mm; font-size: 13pt; color: var(--navy); break-after: avoid; }
.intro { margin-bottom: 2mm; break-inside: avoid; break-after: avoid; }
.part { break-inside: avoid; }
.part ol, .notes ul, .plain ul { margin: 0; padding: 0; list-style: none; }
.part li { display: flex; gap: 2.5mm; padding: 0.8mm 1mm; }
.num {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 5.2mm;
  height: 5.2mm;
  border: 0.3mm solid #fff;
  border-radius: 50%;
  box-shadow: 0 0 0 0.4mm #e67e22;
  background: var(--navy);
  color: #fff;
  font-size: 8.5pt;
  font-weight: 700;
  line-height: 1;
}
.picture { position: relative; margin: 4mm 4mm 5mm; }
.picture img { display: block; width: 100%; border: 0.25mm solid #9aa7b8; }
.mark { position: absolute; border: 0.6mm solid #e67e22; border-radius: 1mm; }
.mark .num { position: absolute; top: -3.4mm; left: -3.4mm; }
.notes {
  margin-top: 3mm;
  padding: 2.5mm 4mm;
  border-left: 1mm solid var(--navy);
  background: var(--zebra);
  break-before: avoid;
  break-inside: avoid;
}
.notes h4 { margin: 0 0 1mm; font-size: 10.5pt; }
.notes li + li, .plain li + li { margin-top: 1.5mm; }
dl { margin: 0; }
dl > div { display: flex; padding: 1.2mm 0; border-bottom: 0.2mm solid var(--soft); break-inside: avoid; }
dt { flex: none; width: 20mm; font-weight: 700; color: var(--navy); }
dd { margin: 0; }
`;

/** For the preview, the PDF and the printer. */
export const buildManual = (
  {
    scope,
    topicId,
    language,
    pictures,
  }: {
    scope: ManualScope;
    topicId: string;
    language: AppLanguage;
    pictures: PictureData;
  },
  target: HtmlTarget,
): BuiltDocument => {
  const says = SAYS[language];
  const strings = stringsFor(language);
  const chapters = chaptersOf(scope, topicId, language);
  const [{ title: chapterTitle, topics }] = chapters;
  const part = {
    all: '',
    chapter: chapterTitle,
    topic: topics[0].topic.title[language],
  }[scope];
  const footer = {
    left: part ? `${says.title}: ${part}` : says.title,
    center: APP,
    page: strings.page,
    of: strings.of,
  };
  const contents =
    scope === 'all'
      ? `<div class="contents"><h2>${says.contents}</h2>
<div class="contents-list">${chapters
          .map(
            (chapter) =>
              `<section><h3>${chapter.number} ${escapeHtml(chapter.title)}</h3>${chapter.topics
                .map(
                  ({ number, topic }) =>
                    `<p>${number} ${escapeHtml(topic.title[language])}</p>`,
                )
                .join('')}</section>`,
          )
          .join('\n')}</div></div>`
      : '';
  const body = chapters.map(
    (chapter) => `<div class="chapter">
<h2>${chapter.number} ${escapeHtml(chapter.title)}</h2>
${chapter.topics.map((one) => topicHtml(one, language, pictures)).join('\n')}
</div>`,
  );
  return {
    html: wrapDocument({
      common: { language },
      context: { target },
      title: `${APP} – ${footer.left}`,
      orientation: 'portrait',
      footer,
      body: `<header class="guide-head"><h1>${says.title}</h1><p>${APP}</p></header>
${contents}
${body.join('\n')}`,
      extraCss: CSS,
    }),
    orientation: 'portrait',
    fileBase: safeFileName(`${APP} ${says.title} ${part}`),
    footer,
  };
};
