import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppMark from './shared/AppMark';
import HelpMenu from './HelpMenu';
import QuickGuideDialog from './export/QuickGuideDialog';
import EventHistoryDialog from './EventHistoryDialog';
import UsbCopyDialog from './UsbCopyDialog';
import useUsbCopy from '../hooks/useUsbCopy';
import { lastUsbCopy, usbCopyLabel } from '../utils/usbCopyText';
import {
  requestProblemReport,
  setReportEventContext,
} from '../utils/problemReport';
import eventPath from '../utils/eventPath';
import ManualDialog from '../manual/ManualDialog';
import { requestTutorial } from '../tutorial/request';
import { setLeaveGuard } from '../utils/backButton';
import type { EventRow } from '../types';
import { t, type ScreenText } from '../../shared/i18n';

/** The three screens of an event, in the order a regatta uses them. */
type EventSection = 'entries' | 'scoring' | 'leaderboard';

const SECTIONS: {
  id: EventSection;
  label: ScreenText;
  icon: string;
  path: (eventName: string) => string;
}[] = [
  {
    id: 'entries',
    label: 'Entries',
    icon: 'fa-users',
    path: (name) => eventPath(name),
  },
  {
    id: 'scoring',
    label: 'Scoring',
    icon: 'fa-flag-checkered',
    path: (name) => eventPath(name, 'heat-race'),
  },
  {
    id: 'leaderboard',
    label: 'Leaderboard',
    icon: 'fa-trophy',
    path: (name) => eventPath(name, 'leaderboard'),
  },
];

interface NavbarProps {
  /** The event this page is about: shows its sections and Undo / History. */
  event?: Pick<EventRow, 'event_id' | 'event_name'> | null;
  /** Which section is open (highlighted, not clickable). */
  section?: EventSection | null;
  /**
   * Pages with unsaved work (the scoring entry, the leaderboard editor) pass
   * their discard-changes check: every navigation from the bar runs through
   * it.
   */
  guardNavigation?: ((go: () => void) => void) | null;
}

/**
 * The top bar. Left: the app (home) and the event's three sections, the
 * main way around an event. Right, quieter: Undo / History, when the last copy
 * on the USB stick was made (once one is chosen) and the Help menu.
 */
function Navbar({
  event = null,
  section = null,
  guardNavigation = null,
}: NavbarProps) {
  const navigate = useNavigate();
  const [manualOpen, setManualOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [usbOpen, setUsbOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const { status: usb } = useUsbCopy();
  const eventId = event?.event_id ?? null;

  const go = (action: () => void) =>
    guardNavigation ? guardNavigation(action) : action();
  // The mouse's back button leaves the page the same way.
  useEffect(() => {
    setLeaveGuard(guardNavigation);
    return () => setLeaveGuard(null);
  }, [guardNavigation]);
  const closeHistory = useCallback(() => setHistoryOpen(false), []);

  // A problem report from this page is about this page's event.
  useEffect(() => {
    setReportEventContext(eventId);
  }, [eventId]);

  return (
    <header className="app-navbar">
      <button
        type="button"
        className="app-navbar-brand"
        onClick={() => go(() => navigate('/'))}
        aria-label={t('Go to home page')}
      >
        <AppMark />
        <span className="app-navbar-brand-name">
          {t('IOM Regatta Manager')}
        </span>
      </button>

      {event && (
        <nav className="app-navbar-sections" aria-label={t('Event sections')}>
          {SECTIONS.map((item) => {
            const current = item.id === section;
            return (
              <button
                key={item.id}
                type="button"
                className="app-navbar-section"
                aria-current={current ? 'page' : undefined}
                onClick={() => {
                  if (current) return;
                  go(() =>
                    navigate(item.path(event.event_name), {
                      state: { event },
                    }),
                  );
                }}
              >
                <i className={`fa ${item.icon}`} aria-hidden="true" />
                {t(item.label)}
              </button>
            );
          })}
        </nav>
      )}

      <div className="app-navbar-tools">
        {eventId != null && (
          <button
            type="button"
            className="app-navbar-tool"
            onClick={() => setHistoryOpen(true)}
            title={t(
              "Take back a mistake, see every change, and the event's backup file",
            )}
          >
            <i className="fa fa-clock-rotate-left" aria-hidden="true" />
            <span className="app-navbar-tool-label">{t('Undo / History')}</span>
          </button>
        )}
        {usb.folder !== null && (
          <button
            type="button"
            className={`app-navbar-tool usb-copy-tool${usb.problem ? ' is-problem' : ''}`}
            onClick={() => setUsbOpen(true)}
            title={
              usb.problem
                ? t(
                    'The copy on the USB stick cannot be made now. Press to see why.',
                  )
                : t('Last copy on the USB stick: {when}', {
                    when: lastUsbCopy(usb) ?? t('none yet'),
                  })
            }
          >
            <i
              className={`fa ${usb.problem ? 'fa-triangle-exclamation' : 'fa-circle-check'}`}
              aria-hidden="true"
            />
            {usbCopyLabel(usb)}
          </button>
        )}
        <HelpMenu
          onStartTutorial={() => go(requestTutorial)}
          onOpenManual={() => setManualOpen(true)}
          onOpenQuickGuide={() => setGuideOpen(true)}
          onOpenUsbCopy={() => setUsbOpen(true)}
          onReportProblem={requestProblemReport}
        />
      </div>

      {usbOpen && <UsbCopyDialog onClose={() => setUsbOpen(false)} />}
      {guideOpen && <QuickGuideDialog onClose={() => setGuideOpen(false)} />}
      {manualOpen && (
        <ManualDialog
          screen={section ?? 'events'}
          onClose={() => setManualOpen(false)}
        />
      )}
      {eventId != null && historyOpen && (
        <EventHistoryDialog eventId={eventId} onClose={closeHistory} />
      )}
    </header>
  );
}

export default Navbar;
