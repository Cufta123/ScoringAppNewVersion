import { test, expect } from '@playwright/test';
import {
  addSailor,
  launchApp,
  closeApp,
  createEvent,
  openEvent,
  uniqueName,
} from './helpers';

/** Who types sixty boats in sees each one arrive. */
test('while boats are entered the list stands beside the form', async () => {
  const name = uniqueName('Layout');
  const { app, window } = await launchApp();
  const size = (width: number, height: number) =>
    app.evaluate(
      ({ BrowserWindow }, [w, h]) => {
        const [shown] = BrowserWindow.getAllWindows();
        shown.unmaximize();
        shown.setContentSize(w, h);
      },
      [width, height],
    );
  const topOf = async (selector: string) =>
    (await window.locator(selector).first().boundingBox())!.y;

  await createEvent(window, name);
  await window.evaluate(async (eventName) => {
    const { eventDB, sailorDB } = (window as any).electron.sqlite;
    const events = await eventDB.readAllEvents();
    const { event_id: id } = events.find(
      (event: any) => event.event_name === eventName,
    );
    const enter = async (i: number): Promise<void> => {
      if (i === 24) return;
      await sailorDB.enterSailorInEvent(
        {
          name: 'Ana',
          surname: `Horvat${i}`,
          birthday: '',
          clubName: 'JK Split',
          country: 'CRO',
          sailNumber: String(31 + i),
          model: 'IOM',
          categoryId: 4,
        },
        id,
      );
      await enter(i + 1);
    };
    await enter(0);
  }, name);
  await window.reload();
  await openEvent(window, name);

  await size(1300, 700);
  await expect
    .poll(async () =>
      Math.abs((await topOf('.entries-list')) - (await topOf('.entries-add'))),
    )
    .toBeLessThan(2);
  const boats = window.locator('.entries-list tbody tr');
  await expect(boats.nth(6)).toBeInViewport({ ratio: 1 });
  // What was added is said beside the button, and nothing lies on it.
  await addSailor(window, { name: 'Zoran', surname: 'Anić', sail: '205' });
  await expect(window.getByText('CRO 205 Zoran Anić added.')).toBeInViewport({
    ratio: 1,
  });
  await expect(window.locator('.Toastify__toast')).toHaveCount(0);
  // Down the list the form is still there.
  await boats.last().scrollIntoViewIfNeeded();
  await expect(
    window.getByRole('button', { name: 'Add sailor' }),
  ).toBeInViewport({ ratio: 1 });

  await size(1000, 700);
  await expect
    .poll(
      async () =>
        (await topOf('.entries-list')) > (await topOf('.entries-add')) + 100,
    )
    .toBe(true);
  await closeApp(app);
});
