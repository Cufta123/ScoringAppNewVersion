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
  const builder = new MenuBuilder({} as BrowserWindow, {
    backupsDir: '/backups',
    errorLogDir: '/logs',
  });

  it('names this app on a Mac, not the template it was made from', () => {
    const all = labels(builder.buildDarwinTemplate());
    expect(all).toContain('About IOM Regatta Manager');
    expect(all).toContain('Hide IOM Regatta Manager');
    expect(all.join('\n')).not.toMatch(/electron/i);
  });
});
