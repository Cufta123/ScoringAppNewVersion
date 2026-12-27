import type { BrowserWindow, MenuItemConstructorOptions } from 'electron';
import MenuBuilder from '../main/menu';

jest.mock('electron', () => ({
  app: { name: 'IOM Regatta Manager' },
  Menu: {},
  shell: {},
}));

const labels = (items: MenuItemConstructorOptions[]): string[] =>
  items.flatMap((item) => [
    item.label ?? '',
    ...labels((item.submenu ?? []) as MenuItemConstructorOptions[]),
  ]);

describe('the menu bar', () => {
  const setFullScreen = jest.fn();
  const onTextSize = jest.fn();
  const webContents = { reload: jest.fn(), toggleDevTools: jest.fn() };
  const window = { setFullScreen, isFullScreen: () => false, webContents };
  beforeEach(() => jest.clearAllMocks());
  const builder = new MenuBuilder(window as unknown as BrowserWindow, {
    backupsDir: '/backups',
    errorLogDir: '/logs',
    onTextSize,
  });

  it('names this app on a Mac, not the template it was made from', () => {
    const all = labels(builder.buildDarwinTemplate());
    expect(all).toContain('About IOM Regatta Manager');
    expect(all).toContain('Hide IOM Regatta Manager');
    expect(all.join('\n')).not.toMatch(/electron/i);
  });

  describe.each(['production', 'development'])('View, in %s', (mode) => {
    const before = process.env.NODE_ENV;
    beforeAll(() => {
      (process.env as Record<string, string>).NODE_ENV = mode;
    });
    afterAll(() => {
      (process.env as Record<string, string | undefined>).NODE_ENV = before;
    });

    it.each([
      [
        'Mac',
        () => builder.buildDarwinTemplate(),
        ['Reload', 'Command+R'],
        ['Toggle Full Screen', 'Ctrl+Command+F'],
        ['Toggle Developer Tools', 'Alt+Command+I'],
      ],
      [
        'Windows',
        () => builder.buildDefaultTemplate(),
        ['&Reload', 'Ctrl+R'],
        ['Toggle &Full Screen', 'F11'],
        ['Toggle &Developer Tools', 'Alt+Ctrl+I'],
      ],
    ])('on %s', (_system, template, reload, fullScreen, devTools) => {
      const view = (template() as MenuItemConstructorOptions[]).find((item) =>
        /^&?View$/.test(item.label ?? ''),
      );
      const all = view?.submenu as MenuItemConstructorOptions[];
      const line = all.findIndex((item) => item.type === 'separator');
      const items = all.slice(line + 1);
      // Before the line: the text size, on the keys browsers have for it.
      const sizes = all.slice(0, line);
      expect(
        sizes
          .filter((item) => item.visible !== false)
          .map((item) => [item.label, item.accelerator]),
      ).toEqual([
        ['Larger Text', 'CommandOrControl+Plus'],
        ['Smaller Text', 'CommandOrControl+-'],
        ['Normal Text', 'CommandOrControl+0'],
      ]);
      sizes.forEach((item) =>
        (item.click as unknown as () => void).call(undefined),
      );
      expect(onTextSize.mock.calls.flat()).toEqual([1, 1, 1, -1, -1, 0]);
      expect(items.map((item) => [item.label, item.accelerator])).toEqual(
        mode === 'development' ? [reload, fullScreen, devTools] : [fullScreen],
      );
      items.forEach((item) =>
        (item.click as unknown as () => void).call(undefined),
      );
      expect(setFullScreen).toHaveBeenLastCalledWith(true);
      const times = mode === 'development' ? 1 : 0;
      expect(webContents.reload).toHaveBeenCalledTimes(times);
      expect(webContents.toggleDevTools).toHaveBeenCalledTimes(times);
    });
  });
});
