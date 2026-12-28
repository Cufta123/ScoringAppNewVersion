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
  uniqueName,
  openCreateForm,
} from './helpers';

// These tests share one app instance and mutate the event list, so they must
// run in order.
test.describe.configure({ mode: 'serial' });

let app: ElectronApplication;
let window: Page;

test.beforeAll(async () => {
  ({ app, window } = await launchApp());
});

test.afterAll(async () => {
  await closeApp(app);
});

test.beforeEach(async () => {
  // Reload to the landing page: the EventForm holds state (e.g. the advanced
  // toggle) and is never unmounted by same-route navigation, so a reload is the
  // reliable way to start each test from a clean form. It also clears toasts.
  await window.reload();
  await window.waitForLoadState('domcontentloaded');
  await expect(
    window.getByRole('heading', { name: 'Events', level: 1 }),
  ).toBeVisible();
  await openCreateForm(window);
});

test('a long event name is shown whole in the list, with its place', async () => {
  await createEvent(
    window,
    uniqueName('Open Championship of the Adriatic, Captain Memorial Trophy'),
  );
  const title = window.locator('.event-item-title', {
    hasText: 'Captain Memorial Trophy',
  });
  const { needed, wide } = await title.evaluate((span) => ({
    needed: span.scrollWidth,
    wide: span.clientWidth,
  }));
  expect(needed).toBeLessThanOrEqual(wide);
});

test('duplicate event name is rejected (case-insensitive)', async () => {
  const name = uniqueName('Dup Regatta');
  await createEvent(window, name);

  // Re-create with a different case — the name-keyed route must stay unique.
  await openCreateForm(window);
  await window.getByLabel('Event name').fill(name.toUpperCase());
  await window.getByLabel('Location').fill('Somewhere');
  await window.getByLabel('Start date').fill('2026-07-01');
  await window.getByLabel('End date').fill('2026-07-02');
  await window.getByRole('button', { name: /Create event/i }).click();

  await expect(window.getByText(/already exists/i)).toBeVisible();
  // Only the original event exists — the uppercase variant was not added.
  await expect(
    window.getByText(name.toUpperCase(), { exact: true }),
  ).toHaveCount(0);
});

test('end-date input is constrained to the start date (no end-before-start)', async () => {
  await window.getByLabel('Start date').fill('2026-08-10');
  // The End date field guards against earlier dates via a `min` attribute that
  // tracks the chosen start date.
  await expect(window.getByLabel('End date')).toHaveAttribute(
    'min',
    '2026-08-10',
  );
});

test('advanced custom discard thresholds reject non-increasing input', async () => {
  await window.getByLabel(/Advanced SHRS options/i).check();
  await window.getByLabel('Qualifying discards').selectOption('custom');

  const thresholdInput = window.getByPlaceholder('e.g. 4,8,16,24');
  // The validation message renders in the dedicated `.form-error` element
  // (the live summary note echoes it too, so scope the assertion).
  const formError = window.locator('.form-error');

  await thresholdInput.fill('8,4');
  await expect(formError).toContainText(/strictly increasing order/i);

  // Non-positive / non-integer values are rejected too.
  await thresholdInput.fill('0,5');
  await expect(formError).toContainText(/positive whole numbers/i);

  // A valid increasing list clears the error and shows the live summary.
  await thresholdInput.fill('3,6,12');
  await expect(formError).toHaveCount(0);
  await expect(window.getByText(/Custom list active/i)).toBeVisible();
});

test('advanced options are hidden until the toggle is enabled', async () => {
  await expect(window.getByLabel('Qualifying discards')).toHaveCount(0);
  await window.getByLabel(/Advanced SHRS options/i).check();
  await expect(window.getByLabel('Qualifying discards')).toBeVisible();
  await window.getByLabel(/Advanced SHRS options/i).uncheck();
  await expect(window.getByLabel('Qualifying discards')).toHaveCount(0);
});

test('renaming an event onto another existing name is rejected', async () => {
  const first = uniqueName('Rename A');
  const second = uniqueName('Rename B');
  await createEvent(window, first);
  await createEvent(window, second);

  // Open the inline editor for the second event and rename it to the first.
  const secondRow = window.locator('.event-row', { hasText: second }).first();
  await secondRow.getByRole('button', { name: 'Edit event' }).click();

  // Scope to the inline edit form — the create form also has an "Event name"
  // field and sits after it in the DOM.
  const editForm = window.locator('.inline-edit-form');
  await editForm.getByLabel('Event name').fill(first);
  await editForm.getByRole('button', { name: /^Save$/ }).click();

  await expect(
    window.getByText(/Another event already uses this name/i),
  ).toBeVisible();
});

test('deleting an event: Escape cancels, confirm moves it to the deleted ones, from where it comes back', async () => {
  const name = uniqueName('Delete Me');
  await createEvent(window, name);

  const row = window.locator('.event-list-stack .event-row', {
    hasText: name,
  });

  // Open the confirm dialog, then dismiss it with Escape — event must survive.
  await row.getByRole('button', { name: 'Delete event' }).click();
  const dialog = window.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await window.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(window.getByText(name)).toBeVisible();

  // Now confirm the deletion for real.
  await row.getByRole('button', { name: 'Delete event' }).click();
  await window.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(row).toHaveCount(0);

  // It waits under "Deleted events", and comes back from there.
  await window.getByText(/^Deleted events \(\d+\)$/).click();
  await window.getByRole('button', { name: `Bring back ${name}` }).click();
  await expect(
    window.getByRole('button', { name: `Bring back ${name}` }),
  ).toHaveCount(0);
  await expect(
    window.locator('.event-list-stack', { hasText: name }),
  ).toBeVisible();

  // Deleted for good only from there, after a second question.
  await window
    .locator('.event-list-stack .event-row', { hasText: name })
    .getByRole('button', { name: 'Delete event' })
    .click();
  await window.getByRole('button', { name: 'Delete', exact: true }).click();
  const deleted = window.locator('.deleted-events');
  if ((await deleted.getAttribute('open')) === null) {
    await deleted.locator('summary').click();
  }
  await deleted
    .getByRole('button', { name: `Delete ${name} for good` })
    .click();
  await window
    .getByRole('button', { name: 'Delete for good', exact: true })
    .last()
    .click();
  await expect(window.getByText(name)).toHaveCount(0);
});

test('delete confirm dialog dismisses on backdrop click', async () => {
  const name = uniqueName('Backdrop Keep');
  await createEvent(window, name);

  const row = window.locator('.event-row', { hasText: name }).first();
  await row.getByRole('button', { name: 'Delete event' }).click();

  const overlay = window.locator('.feedback-modal-overlay');
  await expect(overlay).toBeVisible();
  // Not at once: that is the second half of a double click (below).
  await window.waitForTimeout(700);
  // Click the backdrop itself (top-left corner), not the dialog card.
  await overlay.click({ position: { x: 5, y: 5 } });
  await expect(overlay).toBeHidden();
  await expect(window.getByText(name)).toBeVisible();
});

test('a double click on a button leaves its question open and unanswered', async () => {
  const name = uniqueName('Double');
  await createEvent(window, name);
  const row = window.locator('.event-row', { hasText: name }).first();
  const button = row.getByRole('button', { name: 'Delete event' });
  // Fast, and as slow as an unsteady hand (two single clicks by then).
  const box = (await button.boundingBox())!;
  const spot = [box.x + box.width / 2, box.y + box.height / 2] as const;
  const question = window.getByRole('dialog', { name: /Delete/ });
  await window.mouse.dblclick(...spot);
  await expect(question).toBeVisible();
  await window.waitForTimeout(200);
  await expect(question).toBeVisible();
  await question.getByRole('button', { name: 'Keep event' }).click();
  await expect(question).toBeHidden();

  await window.mouse.click(...spot);
  await window.waitForTimeout(350);
  await window.mouse.click(...spot);
  await window.waitForTimeout(200);
  await expect(question).toBeVisible();
  await question.getByRole('button', { name: 'Keep event' }).click();
  await expect(window.getByText(name)).toBeVisible();
});

test('a double click on Delete deletes, and does not open another event', async () => {
  const kept = uniqueName('Behind');
  await createEvent(window, kept);
  const name = uniqueName('Double Delete');
  await createEvent(window, name);
  const row = window.locator('.event-row', { hasText: name }).first();
  await row.getByRole('button', { name: 'Delete event' }).click();
  const confirm = window
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete', exact: true });
  // Put another event under the button, wherever the list has it now.
  await window.waitForTimeout(700);
  const box = (await confirm.boundingBox())!;
  await window.evaluate((y) => {
    const other = [...document.querySelectorAll('.event-row')].at(-1)!;
    (other as HTMLElement).style.cssText =
      `position: fixed; left: 0; right: 0; top: ${y - 30}px; z-index: 1`;
  }, box.y);
  await window.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await window.mouse.down();
  await window.mouse.up();
  await expect(window.getByRole('dialog')).toHaveCount(0);
  await window.waitForTimeout(100);
  await window.mouse.down({ clickCount: 2 });
  await window.mouse.up({ clickCount: 2 });
  await window.waitForTimeout(500);
  await expect(
    window.getByRole('navigation', { name: 'Event sections' }),
  ).toHaveCount(0);
});
