import fs from 'fs';
import path from 'path';
import ts from 'typescript';
import { isOwnMessage, say } from '../shared/i18n';
import { PLACE } from '../shared/i18n/fill';
import MESSAGES from '../shared/i18n/hr/messages';
import { setAppLanguage } from '../shared/i18n/language';

/**
 * Every message the app makes in English has its Croatian: they are read out
 * of the sources, filled in with samples and said in Croatian, and no English
 * may be left. A new message without one fails here.
 */
const ROOT = path.resolve(__dirname, '../..');
const filesIn = (folder: string): string[] =>
  fs
    .readdirSync(path.join(ROOT, folder), { withFileTypes: true })
    .flatMap((e) => {
      const file = `${folder}/${e.name}`;
      if (e.isDirectory()) return filesIn(file);
      return /\.tsx?$/.test(file) && !/\.d\.ts$/.test(file) ? [file] : [];
    });

/** Not seen by the user, or not a message: log lines, the command line, SQL. */
const NOT_MESSAGES =
  /functions\/problemReport\.ts|main\/loadGuard|useDialogFocus|i18n\/|regatta-core\/(src\/cli|.*test)|database\/(journal|schema)|errorLog|practiceEvent|iocNations|exports\/|manual\/|tutorial\/|guide\//;

/** A choice of words inside is each of its words; anything else a place. */
const choices = (node: ts.Expression): string[] =>
  ts.isConditionalExpression(node)
    ? [...choices(node.whenTrue), ...choices(node.whenFalse)]
    : // eslint-disable-next-line no-use-before-define
      (joined(node) ?? ['§']);

const joined = (node: ts.Node): string[] | null => {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
    return [node.text];
  if (ts.isParenthesizedExpression(node)) return joined(node.expression);
  if (ts.isTemplateExpression(node)) {
    return node.templateSpans.reduce(
      (all, span) => {
        const inner = choices(span.expression);
        return all.flatMap((before) =>
          inner.map((value) => before + value + span.literal.text),
        );
      },
      [node.head.text],
    );
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const [left, right] = [joined(node.left), joined(node.right)];
    return left && right ? left.flatMap((a) => right.map((b) => a + b)) : null;
  }
  return null;
};

const SQL =
  /^\s*\(?(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|PRAGMA|WITH|FROM|WHERE|AND|EXISTS|JOIN|CAST|json_)/;
const isWords = (text: string) =>
  /[A-Za-z]{2,}[ ,.:]+[A-Za-z§“"(]/.test(text) &&
  !SQL.test(text) &&
  // Class names, selectors, columns of a table
  !/^lb-|^tbody |COALESCE|table_name|^\w+\.\w+$|^event_id/.test(text);

const NOT_SHOWN =
  /^(console\.\w+|withoutHistory|notOffered|t|\w+\.(includes|startsWith|setQueryData)|report\w*Load\w*|logError|logToErrorLog|useRef|\w+\.(prepare|exec|querySelector|closest))$/;

const messagesOf = (file: string) => {
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(path.join(ROOT, file), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  const found: { file: string; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) || ts.isTypeNode(node)) return;
    if (ts.isJsxAttribute(node)) return;
    // `where: '…'` names what the app was doing, for the error log.
    if (ts.isPropertyAssignment(node) && node.name.getText() === 'where')
      return;
    if (ts.isCallExpression(node) && NOT_SHOWN.test(node.expression.getText()))
      return;
    const texts = joined(node);
    if (texts) {
      texts.filter(isWords).forEach((text) => {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        found.push({ file: `${file}:${line + 1}`, text });
      });
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
};

const ENGLISH =
  /(?<!\p{L})(the|is|are|was|were|this|that|with|from|for|has|have|cannot|could|not|and|of|it|her|she|boats?|races?|event|results?|by|or|in|at|undo|changed|removed)(?!\p{L})/giu;
const SAMPLES = [
  '7',
  'B2',
  '',
  'Heat B2',
  '2 heats',
  '3 boats',
  '5 races',
  '4 points',
  'imported',
  'restored',
  'CRO 12',
  'DNF',
  'This was not saved.',
];

/**
 * Whole messages as the app makes them, for templates that samples cannot fill
 * in: pieces of a message, or many places of different kinds.
 */
const EXAMPLES = [
  'Cannot undo: the heats of a later round, or the final fleets, were made from the results as this change left them, and undoing it would move boats between them. Correct the result on the leaderboard instead; the heats and fleets stay as they are.',
  'Cannot go back: This event has no qualifying heats yet. Create the heats first.',
  'Cannot undo: the details of CRO 12 were changed again later by “Sailor or boat details changed”. Undo that change first.',
  'Cannot undo: CRO 12, Heat A2 race 3: place 4 (4 points) → DNF (11 points) was changed again later by “Score changed”. Undo that change first.',
  'Heat A2, race 3: no boat was stored on places 3, 4 and 7; the boats behind are moved up (RRS A6.1).',
  'The place of sail 12 must be a whole number of 1 or more, not 3.5.',
  'The place of sail 12 must be a whole number of 1 or more, not "x".',
  'The place of sail 12 must be a whole number of 1 or more (it was empty).',
  'Finished 4 with ZFP (a Z flag penalty): 20% of the DNF score (11) is 2.2, so 4 + 2.2 = 6.2.',
  'Finished 4 (tied, sharing 4.5) with ZFP (a Z flag penalty): 20% of the DNF score (11) is 2.2, so 4.5 + 2.2 = 6.7.',
  'Finished 9 with SCP (a scoring penalty): 30% of the DNF score (11) is 3.3; a penalty cannot make her score worse than DNF, so 11.',
  'DSQ (disqualified), by the protest committee; the boats behind her moved up: one more than the 10 boats in the largest heat = 11.',
  '9 races completed in this series, so 2 worst scores are excluded. Standard rule: after 4 races 1 score is excluded, after 8 races 2, then 1 more every 8 races. She keeps at least one score, and a DNE is never excluded, so 1 score is excluded.',
  '9 races completed in this series, so 2 worst scores are excluded. Standard rule: after 4 races 1 score is excluded, after 8 races 2, then 1 more every 8 races. She keeps at least one score, and a DNE is never excluded, so 0 scores are excluded.',
  '5 races completed in this series, so 1 worst score is excluded.',
  'Scores best first, excluded scores left out: 1, 2, 3 against 1, 2, 3, the same.',
  'Scores from the last race back, excluded scores included: 1, 2 against 1, 3. The 2nd (A2 race 2) decides: 2 against 3.',
  'Sail 12 (CRO) is already registered to Ana Anić. If you add it now, this entry will be scored under Ana Anić, not Iva Ivić.\n\nChoose "Use existing sailor" to enter Ana Anić, or Cancel to correct the sail number or country.',
  'The latest round has been created but not sailed. The Final Series is split from the qualifying races as sailed, so first take that round back with "Undo round" on the Scoring page (or sail it), then start the Final Series.',
  'Warning: "Heat B2" has already completed Race 3.\n\nAccording to SHRS 3.2 the boats should be divided into new heats before racing again.\n\nPress "Score anyway" to score Race 4 in this heat all the same, or "Cancel" to go back and use "Create round" at the top of the heats.',
  'Line 3 of the file: "Croatia" is not an IOC country code (use CRO).',
  'Line 3 of the file: "XX" is not an IOC country code, such as CRO or SLO.',
  'Line 3 of the file: "X" is not a subgroup. Use M, GM, L, U25 or U16, or leave it empty.',
  'Line 3 of the file: "5/1980" is not a birthday the app can read. Write it as 1980-05-31 (year-month-day), or leave it empty.',
  'Finished 4: 4 points.',
  'Tied for 4 at the finish: the points of the places the tied boats fill are shared, 4.5 each.',
  'Heat B2, race 3',
  'Heat B2, race Q3',
];

/** English on purpose: never on the screen, or only looked for in a message. */
const ENGLISH_STAYS =
  /^("mainWindow" is not|The decision log came from|(loading|reading|checking|preparing) the|§ race §, § \(|IOM Regatta Manager: copies)/;

/** Ways to fill in so many places: all of them while they are few. */
const ways = (places: number): string[][] => {
  if (places > 3) {
    let seed = 1;
    const next = () => {
      seed = (seed * 48271) % 2147483647;
      return SAMPLES[seed % SAMPLES.length];
    };
    return Array.from({ length: 6000 }, () =>
      Array.from({ length: places }, next),
    );
  }
  return Array.from({ length: places }).reduce<string[][]>(
    (all) => all.flatMap((way) => SAMPLES.map((next) => [...way, next])),
    [[]],
  );
};

/** What English is left in the best way of filling it in; '' when none. */
const isExample = (text: string) => {
  const parts = text
    .split('§')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'));
  const shape = new RegExp(parts.join('[\\s\\S]*'));
  return EXAMPLES.some((example) => shape.test(example));
};

const leftIn = (text: string): string => {
  if (isExample(text)) return '';
  let best = { left: Infinity, said: '' };
  ways(text.split('§').length - 1).some((way) => {
    let at = -1;
    const filled = text.replace(/§/g, () => {
      at += 1;
      return way[at];
    });
    const said = say(filled);
    const left = said.match(ENGLISH)?.length ?? 0;
    if (left < best.left) best = { left, said };
    return left === 0;
  });
  return best.left === 0 ? '' : best.said;
};

describe('the messages in Croatian', () => {
  beforeAll(() => setAppLanguage('hr'));
  afterAll(() => setAppLanguage('en'));

  it.each(EXAMPLES)('says %s', (example) => {
    const said = say(example);
    expect(said.replace(/“.*?”|„.*?”/g, '').match(ENGLISH) ?? []).toEqual([]);
    expect(said).toMatchSnapshot();
  });

  it('says a message in Croatian whatever a boat or a sailor is called', () => {
    const odd =
      'CRO 12: Ana-Marija “Vjetar” O’Neill; Jadranska Škola Jedrenja i Veslanja No. 1 (Rijeka)';
    const numbers = /^(n|m|k|race|round|place|points|most|total|line|nth)$/;
    const fills: Record<string, string> = { heat: 'Heat B2', fleet: 'Gold' };
    const left = Object.keys(MESSAGES)
      .filter((english) => /\{(boat|sail|who)\}/.test(english))
      .map((english) =>
        english.replace(PLACE, (_all, name: string, forms: string) => {
          if (forms) return forms.split('|')[2];
          return numbers.test(name) ? '3' : (fills[name] ?? odd);
        }),
      )
      // Short pieces of messages: nothing in them to be sure by.
      .filter((text) => text.replaceAll(odd, '').length > 25)
      .filter((text) => !isOwnMessage(text) || say(text) === text);
    expect(left).toEqual([]);
  });

  it('has every message of the app', () => {
    const missing = [
      ...filesIn('src/main'),
      ...filesIn('src/shared'),
      ...filesIn('packages/regatta-core/src'),
      ...filesIn('src/renderer'),
    ]
      .filter((file) => !NOT_MESSAGES.test(file))
      .flatMap(messagesOf)
      .map(({ file, text }) => ({ file, text, left: leftIn(text) }))
      .filter(({ text, left }) => left && !ENGLISH_STAYS.test(text))
      .map(
        ({ file, text, left }) =>
          `${file} ${JSON.stringify(text)} is said ${JSON.stringify(left)}`,
      );
    expect(missing).toEqual([]);
  });
});
