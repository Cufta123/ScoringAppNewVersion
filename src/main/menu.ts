import fs from 'fs';
import path from 'path';
import {
  app,
  Menu,
  shell,
  BrowserWindow,
  MenuItemConstructorOptions,
} from 'electron';
import { say } from '../shared/i18n';
import sendToWindow from './windowMessages';
import reportProblem from './backgroundProblems';

interface DarwinMenuItemConstructorOptions extends MenuItemConstructorOptions {
  selector?: string;
  submenu?: DarwinMenuItemConstructorOptions[] | Menu;
}

/** `shell.openPath` does not fail: it answers with what went wrong. */
const openFolder = async (folder: string) => {
  try {
    fs.mkdirSync(folder, { recursive: true });
    const problem = await shell.openPath(folder);
    if (problem) throw new Error(problem);
  } catch (error) {
    reportProblem({
      where: `opening ${folder}`,
      error,
      title: 'The folder could not be opened',
      meaning: `You can open it yourself: ${folder}`,
    });
  }
};

export default class MenuBuilder {
  mainWindow: BrowserWindow;

  backupsDir: string;

  errorLogDir: string;

  onTextSize: (by: 1 | -1 | 0) => void;

  constructor(
    mainWindow: BrowserWindow,
    {
      backupsDir,
      errorLogDir,
      onTextSize,
    }: {
      backupsDir: string;
      errorLogDir: string;
      /** Bigger (1), smaller (-1) or normal (0) text. */
      onTextSize: (by: 1 | -1 | 0) => void;
    },
  ) {
    this.mainWindow = mainWindow;
    this.backupsDir = backupsDir;
    this.errorLogDir = errorLogDir;
    this.onTextSize = onTextSize;
  }

  /**
   * Help menu. It used to be the template project's links to electronjs.org;
   * what a race officer actually needs from here is the safety copies.
   */
  buildHelpSubmenu(): MenuItemConstructorOptions[] {
    return [
      {
        // Opens the form in the window (ProblemReportHost); reachable even
        // when a screen is broken and its Navbar button is not.
        label: say('Report a Problem…'),
        click: () => {
          sendToWindow(this.mainWindow.webContents, 'app:openProblemReport');
        },
      },
      { type: 'separator' },
      {
        label: say('Open Backups Folder'),
        click: () => {
          openFolder(this.backupsDir);
        },
      },
      {
        label: say('Open Data Folder'),
        click: () => {
          openFolder(path.dirname(this.backupsDir));
        },
      },
      {
        // errors.log: every error, with the code the screen showed.
        label: say('Open Error Log'),
        click: () => {
          const file = path.join(this.errorLogDir, 'errors.log');
          if (fs.existsSync(file)) shell.showItemInFolder(file);
          else openFolder(this.errorLogDir);
        },
      },
    ];
  }

  buildMenu(): Menu {
    if (
      process.env.NODE_ENV === 'development' ||
      process.env.DEBUG_PROD === 'true'
    ) {
      this.setupDevelopmentEnvironment();
    }

    return this.drawMenu();
  }

  /** The menu in the app's language: again when another one is chosen. */
  drawMenu(): Menu {
    const template =
      process.platform === 'darwin'
        ? this.buildDarwinTemplate()
        : this.buildDefaultTemplate();

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);

    return menu;
  }

  setupDevelopmentEnvironment(): void {
    this.mainWindow.webContents.on('context-menu', (_, props) => {
      const { x, y } = props;

      Menu.buildFromTemplate([
        {
          label: say('Inspect element'),
          click: () => {
            this.mainWindow.webContents.inspectElement(x, y);
          },
        },
      ]).popup({ window: this.mainWindow });
    });
  }

  /** The text size, with the keys every browser has for it. */
  private buildTextSizeItems(): MenuItemConstructorOptions[] {
    const item = (label: string, key: string, by: 1 | -1 | 0) => ({
      label: say(label),
      accelerator: `CommandOrControl+${key}`,
      click: () => this.onTextSize(by),
    });
    return [
      item('Larger Text', 'Plus', 1),
      // "+" without Shift, and on the number pad.
      ...['=', 'numadd'].map((key) => ({
        ...item('Larger Text', key, 1),
        visible: false,
        acceleratorWorksWhenHidden: true,
      })),
      item('Smaller Text', '-', -1),
      {
        ...item('Smaller Text', 'numsub', -1),
        visible: false,
        acceleratorWorksWhenHidden: true,
      },
      item('Normal Text', '0', 0),
      { type: 'separator' },
    ];
  }

  /**
   * The View menu, each item as its label and shortcut on this system. Reload
   * and the developer tools are only for whoever works on the app.
   */
  private buildViewSubmenu(
    reload: [string, string],
    fullScreen: [string, string],
    devTools: [string, string],
  ): MenuItemConstructorOptions[] {
    const item = (
      [label, accelerator]: [string, string],
      click: () => void,
    ): MenuItemConstructorOptions => ({
      label: say(label),
      accelerator,
      click,
    });
    const toggleFullScreen = item(fullScreen, () =>
      this.mainWindow.setFullScreen(!this.mainWindow.isFullScreen()),
    );
    if (
      process.env.NODE_ENV !== 'development' &&
      process.env.DEBUG_PROD !== 'true'
    ) {
      return [...this.buildTextSizeItems(), toggleFullScreen];
    }
    return [
      ...this.buildTextSizeItems(),
      item(reload, () => this.mainWindow.webContents.reload()),
      toggleFullScreen,
      item(devTools, () => this.mainWindow.webContents.toggleDevTools()),
    ];
  }

  buildDarwinTemplate(): MenuItemConstructorOptions[] {
    const subMenuAbout: DarwinMenuItemConstructorOptions = {
      label: app.name,
      submenu: [
        {
          label: say(`About ${app.name}`),
          selector: 'orderFrontStandardAboutPanel:',
        },
        { type: 'separator' },
        { label: say('Services'), submenu: [] },
        { type: 'separator' },
        {
          label: say(`Hide ${app.name}`),
          accelerator: 'Command+H',
          selector: 'hide:',
        },
        {
          label: say('Hide Others'),
          accelerator: 'Command+Shift+H',
          selector: 'hideOtherApplications:',
        },
        { label: say('Show All'), selector: 'unhideAllApplications:' },
        { type: 'separator' },
        {
          label: say('Quit'),
          accelerator: 'Command+Q',
          click: () => {
            app.quit();
          },
        },
      ],
    };
    const subMenuEdit: DarwinMenuItemConstructorOptions = {
      label: say('Edit'),
      submenu: [
        { label: say('Undo'), accelerator: 'Command+Z', selector: 'undo:' },
        {
          label: say('Redo'),
          accelerator: 'Shift+Command+Z',
          selector: 'redo:',
        },
        { type: 'separator' },
        { label: say('Cut'), accelerator: 'Command+X', selector: 'cut:' },
        { label: say('Copy'), accelerator: 'Command+C', selector: 'copy:' },
        { label: say('Paste'), accelerator: 'Command+V', selector: 'paste:' },
        {
          label: say('Select All'),
          accelerator: 'Command+A',
          selector: 'selectAll:',
        },
      ],
    };
    const subMenuView: MenuItemConstructorOptions = {
      label: say('View'),
      submenu: this.buildViewSubmenu(
        ['Reload', 'Command+R'],
        ['Toggle Full Screen', 'Ctrl+Command+F'],
        ['Toggle Developer Tools', 'Alt+Command+I'],
      ),
    };
    const subMenuWindow: DarwinMenuItemConstructorOptions = {
      label: say('Window'),
      submenu: [
        {
          label: say('Minimize'),
          accelerator: 'Command+M',
          selector: 'performMiniaturize:',
        },
        {
          label: say('Close'),
          accelerator: 'Command+W',
          selector: 'performClose:',
        },
        { type: 'separator' },
        { label: say('Bring All to Front'), selector: 'arrangeInFront:' },
      ],
    };
    const subMenuHelp: MenuItemConstructorOptions = {
      label: say('Help'),
      submenu: this.buildHelpSubmenu(),
    };

    return [subMenuAbout, subMenuEdit, subMenuView, subMenuWindow, subMenuHelp];
  }

  buildDefaultTemplate() {
    const templateDefault = [
      {
        label: say('&File'),
        submenu: [
          {
            label: say('&Close'),
            accelerator: 'Ctrl+W',
            click: () => {
              this.mainWindow.close();
            },
          },
        ],
      },
      {
        label: say('&View'),
        submenu: this.buildViewSubmenu(
          ['&Reload', 'Ctrl+R'],
          ['Toggle &Full Screen', 'F11'],
          ['Toggle &Developer Tools', 'Alt+Ctrl+I'],
        ),
      },
      {
        label: say('Help'),
        submenu: this.buildHelpSubmenu(),
      },
    ];

    return templateDefault;
  }
}
