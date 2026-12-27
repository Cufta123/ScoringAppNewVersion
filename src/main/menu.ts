import fs from 'fs';
import path from 'path';
import {
  app,
  Menu,
  shell,
  BrowserWindow,
  MenuItemConstructorOptions,
} from 'electron';
import sendToWindow from './windowMessages';

interface DarwinMenuItemConstructorOptions extends MenuItemConstructorOptions {
  selector?: string;
  submenu?: DarwinMenuItemConstructorOptions[] | Menu;
}

export default class MenuBuilder {
  mainWindow: BrowserWindow;

  backupsDir: string;

  errorLogDir: string;

  constructor(
    mainWindow: BrowserWindow,
    { backupsDir, errorLogDir }: { backupsDir: string; errorLogDir: string },
  ) {
    this.mainWindow = mainWindow;
    this.backupsDir = backupsDir;
    this.errorLogDir = errorLogDir;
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
        label: 'Report a Problem…',
        click: () => {
          sendToWindow(this.mainWindow.webContents, 'app:openProblemReport');
        },
      },
      { type: 'separator' },
      {
        label: 'Open Backups Folder',
        click: () => {
          fs.mkdirSync(this.backupsDir, { recursive: true });
          shell.openPath(this.backupsDir);
        },
      },
      {
        label: 'Open Data Folder',
        click: () => {
          shell.openPath(path.dirname(this.backupsDir));
        },
      },
      {
        // errors.log: every error, with the code the screen showed.
        label: 'Open Error Log',
        click: () => {
          fs.mkdirSync(this.errorLogDir, { recursive: true });
          const file = path.join(this.errorLogDir, 'errors.log');
          if (fs.existsSync(file)) shell.showItemInFolder(file);
          else shell.openPath(this.errorLogDir);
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
          label: 'Inspect element',
          click: () => {
            this.mainWindow.webContents.inspectElement(x, y);
          },
        },
      ]).popup({ window: this.mainWindow });
    });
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
    ): MenuItemConstructorOptions => ({ label, accelerator, click });
    const toggleFullScreen = item(fullScreen, () =>
      this.mainWindow.setFullScreen(!this.mainWindow.isFullScreen()),
    );
    if (
      process.env.NODE_ENV !== 'development' &&
      process.env.DEBUG_PROD !== 'true'
    ) {
      return [toggleFullScreen];
    }
    return [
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
          label: `About ${app.name}`,
          selector: 'orderFrontStandardAboutPanel:',
        },
        { type: 'separator' },
        { label: 'Services', submenu: [] },
        { type: 'separator' },
        {
          label: `Hide ${app.name}`,
          accelerator: 'Command+H',
          selector: 'hide:',
        },
        {
          label: 'Hide Others',
          accelerator: 'Command+Shift+H',
          selector: 'hideOtherApplications:',
        },
        { label: 'Show All', selector: 'unhideAllApplications:' },
        { type: 'separator' },
        {
          label: 'Quit',
          accelerator: 'Command+Q',
          click: () => {
            app.quit();
          },
        },
      ],
    };
    const subMenuEdit: DarwinMenuItemConstructorOptions = {
      label: 'Edit',
      submenu: [
        { label: 'Undo', accelerator: 'Command+Z', selector: 'undo:' },
        { label: 'Redo', accelerator: 'Shift+Command+Z', selector: 'redo:' },
        { type: 'separator' },
        { label: 'Cut', accelerator: 'Command+X', selector: 'cut:' },
        { label: 'Copy', accelerator: 'Command+C', selector: 'copy:' },
        { label: 'Paste', accelerator: 'Command+V', selector: 'paste:' },
        {
          label: 'Select All',
          accelerator: 'Command+A',
          selector: 'selectAll:',
        },
      ],
    };
    const subMenuView: MenuItemConstructorOptions = {
      label: 'View',
      submenu: this.buildViewSubmenu(
        ['Reload', 'Command+R'],
        ['Toggle Full Screen', 'Ctrl+Command+F'],
        ['Toggle Developer Tools', 'Alt+Command+I'],
      ),
    };
    const subMenuWindow: DarwinMenuItemConstructorOptions = {
      label: 'Window',
      submenu: [
        {
          label: 'Minimize',
          accelerator: 'Command+M',
          selector: 'performMiniaturize:',
        },
        { label: 'Close', accelerator: 'Command+W', selector: 'performClose:' },
        { type: 'separator' },
        { label: 'Bring All to Front', selector: 'arrangeInFront:' },
      ],
    };
    const subMenuHelp: MenuItemConstructorOptions = {
      label: 'Help',
      submenu: this.buildHelpSubmenu(),
    };

    return [subMenuAbout, subMenuEdit, subMenuView, subMenuWindow, subMenuHelp];
  }

  buildDefaultTemplate() {
    const templateDefault = [
      {
        label: '&File',
        submenu: [
          {
            label: '&Close',
            accelerator: 'Ctrl+W',
            click: () => {
              this.mainWindow.close();
            },
          },
        ],
      },
      {
        label: '&View',
        submenu: this.buildViewSubmenu(
          ['&Reload', 'Ctrl+R'],
          ['Toggle &Full Screen', 'F11'],
          ['Toggle &Developer Tools', 'Alt+Ctrl+I'],
        ),
      },
      {
        label: 'Help',
        submenu: this.buildHelpSubmenu(),
      },
    ];

    return templateDefault;
  }
}
