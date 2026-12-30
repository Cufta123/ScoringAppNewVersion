import {
  test,
  expect,
  type ElectronApplication,
  type Page,
} from '@playwright/test';
import {
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  addSailor,
  createHeats,
  leaveScoring,
  uniqueName,
} from './helpers';

// All scoring tests share one event + heat. They run serially; each test resets
// to a fresh scoring screen via `enterFreshScoring` (remounting the scoring
// component clears its internal state).
test.describe.configure({ mode: 'serial' });

let app: ElectronApplication;
let window: Page;

async function enterFreshScoring(): Promise<void> {
  // leaveScoring clears lingering toasts first — bottom-left toasts can
  // overlay the heat cards / Start Scoring button and intercept the clicks
  // below — and discards any finish order left over from the previous test.
  await leaveScoring(window);

  await window
    .locator('.heat-column[aria-label="Heat A1"]')
    .getByRole('button', { name: /^Score (race|this heat)/ })
    .click();
  await expect(
    window.getByRole('button', { name: /Submit scores/i }),
  ).toBeVisible();
}

test.beforeAll(async () => {
  ({ app, window } = await launchApp());

  const eventName = uniqueName('Scoring E2E');
  await createEvent(window, eventName);
  await openEvent(window, eventName);

  await addSailor(window, { name: 'Alice', surname: 'Skipper', sail: '101' });
  await addSailor(window, { name: 'Bob', surname: 'Helm', sail: '102' });
  await addSailor(window, { name: 'Cara', surname: 'Crew', sail: '103' });

  await window.getByRole('button', { name: /Go to Scoring/i }).click();
  await createHeats(window, 1);
});

test.afterAll(async () => {
  await closeApp(app);
});

test('submit is guarded until every boat is scored, with live progress', async () => {
  await enterFreshScoring();

  await expect(window.getByText('0 / 3', { exact: true })).toBeVisible();

  // Submitting early is blocked with a helpful message. The button is only
  // aria-disabled (still clickable), so force the click to exercise the guard.
  await window
    .getByRole('button', { name: /Submit scores/i })
    .click({ force: true });
  await expect(
    window.getByText(/Some boats are not scored yet/i),
  ).toBeVisible();
  await expect(window.getByText(/Still missing/i)).toBeVisible();

  // Click boat rows to add them; the progress indicator tracks the count.
  await window.getByRole('row', { name: /101/ }).click();
  await expect(window.getByText('1 / 3', { exact: true })).toBeVisible();
  await window.getByRole('row', { name: /102/ }).click();
  await window.getByRole('row', { name: /103/ }).click();
  await expect(window.getByText('All 3 scored', { exact: true })).toBeVisible();
});

test('selecting a non-finish penalty auto-adds the boat to the finish order', async () => {
  await enterFreshScoring();

  await window.getByLabel('Penalty for sail 101').selectOption('DNS');

  await expect(
    window.locator('.finish-list li', { hasText: 'Sail #101' }),
  ).toBeVisible();
  await expect(window.getByText('1 / 3', { exact: true })).toBeVisible();

  // The boat's row reflects the DNS code in the place column.
  await expect(window.getByRole('row', { name: /101/ })).toContainText('DNS');
});

test('a position-keeping penalty (ZFP) keeps the finishing place', async () => {
  await enterFreshScoring();

  await window.getByRole('row', { name: /101/ }).click();
  await window.getByRole('row', { name: /102/ }).click();
  await window.getByLabel('Penalty for sail 101').selectOption('ZFP');

  const item = window.locator('.finish-list li', { hasText: 'Sail #101' });
  await expect(item.locator('.finish-place')).toContainText('ZFP');
  // ZFP retains the boat's finishing place (1.) alongside the code.
  await expect(item.locator('.finish-place')).toContainText('1');
});

test('finish order can be reordered with the up/down controls', async () => {
  await enterFreshScoring();

  await window.getByRole('row', { name: /101/ }).click();
  await window.getByRole('row', { name: /102/ }).click();
  await window.getByRole('row', { name: /103/ }).click();

  await expect(window.locator('.finish-list li').first()).toContainText(
    'Sail #101',
  );

  await window.getByRole('button', { name: 'Move sail 101 down' }).click();
  await expect(window.locator('.finish-list li').first()).toContainText(
    'Sail #102',
  );
});

test('a dragged boat lands where the line is', async () => {
  await enterFreshScoring();
  for (const sail of [/101/, /102/, /103/]) {
    await window.getByRole('row', { name: sail }).click();
  }
  const rows = window.locator('.finish-list li');
  const order = async () =>
    (await rows.locator('.finish-sail').allTextContents()).map((text) =>
      text.replace('Sail #', ''),
    );

  // All of the list on the screen first: in a small window Playwright scrolls
  // to the row in the middle of the drag, and the drag never starts.
  await rows.nth(1).evaluate((row) => row.scrollIntoView({ block: 'center' }));
  // A row is as high as the letters of this computer make it.
  const { height } = (await rows.nth(2).boundingBox())!;
  const lower = { x: 80, y: Math.round(height * 0.8) };

  // Down, to the upper half of the last row: between the other two.
  const grip = { sourcePosition: { x: 80, y: 8 } };
  await rows
    .nth(0)
    .dragTo(rows.nth(2), { ...grip, targetPosition: { x: 80, y: 6 } });
  await expect.poll(order).toEqual(['102', '101', '103']);

  // Down, to its lower half: last.
  await rows.nth(0).dragTo(rows.nth(2), { ...grip, targetPosition: lower });
  await expect.poll(order).toEqual(['101', '103', '102']);

  // Up, to the upper half of the first row: first.
  await rows
    .nth(2)
    .dragTo(rows.nth(0), { ...grip, targetPosition: { x: 80, y: 6 } });
  await expect.poll(order).toEqual(['102', '101', '103']);
});

test('a double click in the finish order is one press, on one boat', async () => {
  await enterFreshScoring();
  for (const sail of [/101/, /102/, /103/]) {
    await window.getByRole('row', { name: sail }).dblclick();
  }
  const sails = window.locator('.finish-list .finish-sail');
  await expect(sails).toHaveText(['Sail #101', 'Sail #102', 'Sail #103']);

  // Later than the moment after a page opens, which has a rule of its own.
  await window.waitForTimeout(700);
  await window.getByRole('button', { name: 'Move sail 103 up' }).dblclick();
  await expect(sails).toHaveText(['Sail #101', 'Sail #103', 'Sail #102']);
  await window
    .getByRole('button', { name: 'Remove sail 101 from finish order' })
    .dblclick();
  await expect(sails).toHaveText(['Sail #103', 'Sail #102']);
});

test('a wrong step in the finish order is taken back, and brought back', async () => {
  await enterFreshScoring();
  await window.getByLabel('Add sail numbers manually').fill('101 102 103');
  await window.keyboard.press('Enter');
  const sails = window.locator('.finish-list .finish-sail');
  const tie = window.getByLabel('Sail 102 tied with the boat above');
  await tie.click();
  await expect(
    window.getByText('Last step: sail 102 level with 101.'),
  ).toBeVisible();
  await window
    .getByRole('button', { name: 'Remove sail 101 from finish order' })
    .click();
  await expect(sails).toHaveText(['Sail #102', 'Sail #103']);

  await window.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(sails).toHaveText(['Sail #101', 'Sail #102', 'Sail #103']);
  await expect(tie).toHaveAttribute('aria-pressed', 'true');
  const said = window.getByText('Undone: sail 101 removed.');
  await expect(said).toBeVisible();
  // In full, also on the smallest laptop screen.
  const size = await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].getContentSize(),
  );
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1024, 600);
  });
  await window.waitForTimeout(300);
  // Not cut, and the rows below stay where they are, also where wide letters
  // leave it too little room for one line.
  const measure = (width: string) =>
    said.evaluate((p: HTMLElement, room) => {
      p.style.maxWidth = room;
      return {
        // (Some letters reach a pixel or two out of their line.)
        cut:
          p.scrollWidth > p.clientWidth || p.scrollHeight > p.clientHeight + 4,
        words: p.offsetHeight,
        row: p.parentElement!.offsetHeight,
      };
    }, width);
  const narrow = await measure('130px');
  const wide = await measure('');
  expect([wide.cut, narrow.cut]).toEqual([false, false]);
  expect(narrow.words).toBeGreaterThanOrEqual(wide.words);
  expect(narrow.row).toBe(wide.row);
  await app.evaluate(({ BrowserWindow }, [width, height]) => {
    BrowserWindow.getAllWindows()[0].setContentSize(width, height);
  }, size);
  await window.getByRole('button', { name: 'Bring it back' }).click();
  await expect(sails).toHaveText(['Sail #102', 'Sail #103']);

  // From the keyboard, with the box empty; what is typed in it keeps the key.
  await window.keyboard.press('ControlOrMeta+z');
  await expect(sails).toHaveCount(3);
  await window.keyboard.type('10');
  await window.keyboard.press('ControlOrMeta+z');
  await expect(sails).toHaveCount(3);
});

test('sail numbers typed after a click go into the box', async () => {
  await enterFreshScoring();
  await window.getByRole('row', { name: /101/ }).click();
  await window.keyboard.type('102');
  await window.keyboard.press('Enter');
  const sails = window.locator('.finish-list .finish-sail');
  await expect(sails).toHaveText(['Sail #101', 'Sail #102']);

  // The Enter adds the next boat, and does not press the button again.
  const tie = window.getByLabel('Sail 102 tied with the boat above');
  await tie.click();
  await window.keyboard.type('103');
  await window.keyboard.press('Enter');
  await expect(sails).toHaveText(['Sail #101', 'Sail #102', 'Sail #103']);
  await expect(tie).toHaveAttribute('aria-pressed', 'true');

  // The box with a boat's place keeps what is typed in it.
  await window.getByLabel(/^Finishing place for sail 103/).click();
  await window.keyboard.type('1');
  await window.keyboard.press('Enter');
  await expect(sails.first()).toHaveText('Sail #103');
});

test('a button in the finish order works for a hand that shakes', async () => {
  await enterFreshScoring();
  for (const sail of [/101/, /102/, /103/]) {
    await window.getByRole('row', { name: sail }).click();
  }
  // The pointer moves a little between pressing and letting go.
  const press = async (name: string) => {
    const button = window.getByRole('button', { name });
    await button.scrollIntoViewIfNeeded();
    const box = (await button.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await window.mouse.move(x, y);
    await window.mouse.down();
    await window.mouse.move(x + 3, y + 2);
    await window.mouse.move(x + 6, y + 1);
    await window.mouse.up();
  };
  const sails = window.locator('.finish-list .finish-sail');
  await press('Move sail 103 up');
  await expect(sails).toHaveText(['Sail #101', 'Sail #103', 'Sail #102']);
  await press('Remove sail 101 from finish order');
  await expect(sails).toHaveText(['Sail #103', 'Sail #102']);
});

test('a double click on Score enters no boat', async () => {
  await leaveScoring(window);
  const button = window
    .locator('.heat-column[aria-label="Heat A1"]')
    .getByRole('button', { name: /^Score (race|this heat)/ });
  // At the height where the scoring view has its boats, as at the foot of the
  // card of a full heat.
  await button.evaluate((element) => {
    element.style.cssText = 'position: fixed; left: 60px; top: 330px';
  });
  const box = (await button.boundingBox())!;
  await window.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await window.mouse.down();
  await window.mouse.up();
  const row = window.getByRole('row', { name: /102/ });
  await expect(row).toBeVisible();
  await row.evaluate((element, top) => {
    element.style.cssText = `position: fixed; left: 0; top: ${top}px`;
  }, box.y);
  await window.mouse.down({ clickCount: 2 });
  await window.mouse.up({ clickCount: 2 });
  await expect(window.getByText('0 / 3', { exact: true })).toBeVisible();
  // A click of its own counts.
  await window.mouse.down();
  await window.mouse.up();
  await expect(window.getByText('1 / 3', { exact: true })).toBeVisible();
});

test('a boat can be removed from the finish order', async () => {
  await enterFreshScoring();

  await window.getByRole('row', { name: /101/ }).click();
  await window.getByRole('row', { name: /102/ }).click();
  await window.getByRole('row', { name: /103/ }).click();
  await expect(window.getByText('All 3 scored', { exact: true })).toBeVisible();

  await window
    .getByRole('button', { name: 'Remove sail 102 from finish order' })
    .click();

  await expect(window.getByText('Sail #102')).toHaveCount(0);
  await expect(window.getByText('2 / 3', { exact: true })).toBeVisible();
});

test('manual sail-number entry rejects numbers not in the heat', async () => {
  await enterFreshScoring();

  await window.getByLabel('Add sail numbers manually').fill('999');
  await window.getByLabel('Add sail number to finish order').click();

  // Said under the typing box, in the page (not in a toast).
  await expect(window.getByText('Unknown sail numbers.')).toBeVisible();
  await expect(window.locator('.Toastify__toast')).toHaveCount(0);
  await expect(
    window.getByText(/No boat of this event has 999\..*Entries page/),
  ).toBeVisible();
  // Nothing was added to the finish order.
  await expect(window.getByText('Sail #999')).toHaveCount(0);

  // One left out in the middle: the boats after her stand too high.
  await window.getByLabel('Add sail numbers manually').fill('101 999 102');
  await window.getByLabel('Add sail number to finish order').click();
  await expect(
    window.getByText(/so too high now: 102\..*in front of 102/),
  ).toBeVisible();
  // All three are in: the number typed too much is not a missing boat.
  await window.getByLabel('Add sail numbers manually').fill('998 103 101');
  await window.getByLabel('Add sail number to finish order').click();
  await expect(
    window.getByText(/No boat of this event has 998\./),
  ).toBeVisible();
  await expect(window.getByText('Check the places.')).toBeHidden();
  await expect(window.getByText(/left where they were: 101\./)).toBeVisible();
});

test('submitting a complete race records it and the entries say so', async () => {
  await enterFreshScoring();

  await window.getByRole('row', { name: /101/ }).click();
  await window.getByRole('row', { name: /102/ }).click();
  await window.getByRole('row', { name: /103/ }).click();
  await window.getByRole('button', { name: /Submit scores/i }).click();

  // Back on the heat list, Race 1 is recorded: the one fleet's card now
  // speaks about the race being sailed (race 2) and offers to undo race 1.
  const card = window.locator('.heat-column[aria-label="Heat A1"]');
  await expect(card.locator('.heat-status')).toHaveText(
    /Race 2 not scored yet/,
  );
  await expect(card.getByRole('button', { name: /Undo race 1/ })).toBeVisible();

  // Once a race is scored, a boat is added as a late entry only.
  await window
    .getByRole('navigation', { name: 'Event sections' })
    .getByRole('button', { name: 'Entries' })
    .click();
  await expect(
    window.getByRole('button', { name: 'Add a late boat…' }),
  ).toBeVisible();
  await expect(window.getByRole('button', { name: 'Add sailor' })).toBeHidden();
  await expect(window.getByLabel('Remove boat 101 from event')).toBeHidden();
});

test('the message about the saved race is not in the way of undoing it', async () => {
  // A small laptop: the toast's corner is where the dialog has its buttons.
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1024, 700);
  });
  await window
    .getByRole('navigation', { name: 'Event sections' })
    .getByRole('button', { name: 'Scoring' })
    .click();
  await enterFreshScoring();
  await window.getByRole('row', { name: /101/ }).click();
  await window.getByRole('row', { name: /102/ }).click();
  await window.getByRole('row', { name: /103/ }).click();
  await window.getByRole('button', { name: /Submit scores/i }).click();
  const saved = window.getByText('Race saved', { exact: true });
  await expect(saved).toBeVisible();

  await window.getByRole('button', { name: 'Undo / History' }).click();
  const dialog = window.getByRole('dialog', { name: /Undo and history/i });
  await expect(saved).toBeHidden({ timeout: 1500 });
  await dialog
    .getByRole('button', { name: /^Undo last change/ })
    .click({ timeout: 2000 });
  await dialog
    .getByRole('button', { name: /^Yes, undo/ })
    .click({ timeout: 2000 });
  await expect(
    dialog.getByText(/Done\. The results were worked out again/),
  ).toBeVisible();
});

test('three boats level: every button stays inside its row', async () => {
  // The smallest laptop screen, where the note beside the buttons is long.
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0].setContentSize(1024, 600);
  });
  await window.getByRole('button', { name: 'Close', exact: true }).click();
  await enterFreshScoring();
  await window.getByRole('row', { name: /101/ }).click();
  await window.getByRole('row', { name: /102/ }).click();
  await window.getByRole('row', { name: /103/ }).click();
  await window.getByLabel('Sail 102 tied with the boat above').click();
  await window.getByLabel('Sail 103 tied with the boat above').click();
  await expect(window.getByText('Level with 101 and 102:')).toBeVisible();

  const past = await window.locator('.finish-item').evaluateAll((rows) =>
    rows.map((row) => {
      const remove = row.querySelector('.finish-remove-btn')!;
      return (
        remove.getBoundingClientRect().right - row.getBoundingClientRect().right
      );
    }),
  );
  expect(past).toHaveLength(3);
  expect(Math.max(...past)).toBeLessThanOrEqual(0);
});

test('the boat list fits a small laptop: headings apart, missing boats two lines at most', async () => {
  await enterFreshScoring();
  // The words of a heading end before those of the next one begin (measured on
  // the words: wide letters may use a little of the space between).
  const gaps = await window
    .locator('.scoring-table th')
    .evaluateAll((heads) => {
      const words = heads.map((head) => {
        const range = document.createRange();
        range.selectNodeContents(head);
        return range.getBoundingClientRect();
      });
      return words.slice(1).map((word, i) => word.left - words[i].right);
    });
  expect(gaps).toHaveLength(4);
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(4);

  const heights = () =>
    window
      .locator('.scoring-table tbody tr')
      .evaluateAll((rows) => rows.map((row) => row.clientHeight));
  // The check that is not shown yet takes no line of its own. (With the wider
  // letters of Linux, which no race office uses, it may.)
  expect(Math.max(...(await heights()))).toBeLessThanOrEqual(
    process.platform === 'linux' ? 56 : 45,
  );
  await window.getByRole('button', { name: /Submit scores/i }).click();
  await expect(window.getByText('Missing', { exact: true })).toHaveCount(3);
  expect(Math.max(...(await heights()))).toBeLessThanOrEqual(56);
});
