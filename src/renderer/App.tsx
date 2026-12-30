import React, { useEffect, useLayoutEffect, useState } from 'react';
import {
  HashRouter as Router,
  Routes,
  Route,
  useLocation,
} from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import '@fortawesome/fontawesome-free/css/all.min.css';
import { ToastContainer, toast } from 'react-toastify';
import './fonts/fonts.css';
import './App.css';
import LandingPage from './pages/LandingPage/LandingPage';
import EventPage from './pages/EventPage/EventPage';
import HeatRacePage from './pages/HeatRacePage/HeatRacePage';
import LeaderboardPage from './pages/LeaderboardPage/LeaderboardPage';
import ConfirmDialogHost from './components/shared/ConfirmDialogHost';
import ProblemReportHost from './components/ProblemReportHost';
import ToastClose from './components/shared/ToastClose';
import RecoveredNotice from './components/RecoveredNotice';
import UsbCopyWatch from './components/UsbCopyWatch';
import ErrorBoundary from './components/ErrorBoundary';
import Tutorial from './tutorial/Tutorial';
import useLanguage from './hooks/useLanguage';
import { createQueryClient } from './api/queryClient';
import { ignoreSecondClick, watchDoubleClicks } from './utils/doubleClick';
import { rememberPage, watchBackButton } from './utils/backButton';
import {
  BACKUP_TOAST,
  reportBackground,
  reportError,
  reportWarning,
  toastPosition,
} from './utils/userFeedback';
import { t } from '../shared/i18n';

/**
 * By hand: the address after the # is the page (HashRouter), so following the
 * link left an empty window, without a button to get back.
 */
const skipToMain = (event: React.MouseEvent) => {
  event.preventDefault();
  document.getElementById('main-content')?.focus();
};

/** What every page change does, wherever it came from. */
function PageChange() {
  const { key, pathname } = useLocation();
  // A double click that opened a page presses nothing on that page.
  useLayoutEffect(ignoreSecondClick, [pathname]);
  useLayoutEffect(watchBackButton, []);
  useLayoutEffect(rememberPage, [key]);
  return null;
}

function App() {
  // A new language draws every page again, with all that is typed in it.
  useLanguage();
  // The one cache of what the main process answered (api/queryClient.ts);
  // writes invalidate what they touched (api/writes.ts).
  const [queryClient] = useState(createQueryClient);
  // The tutorial is offered after what must be read first.
  const [mayOffer, setMayOffer] = useState(false);

  useEffect(watchDoubleClicks, []);

  useEffect(() => {
    // Anything no screen caught itself. The reason (or, for a fault in the
    // app, a code that is also in the error log) is shown with it.
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      reportError('That did not work.', event.reason);
    };

    const onWindowError = (event: ErrorEvent) => {
      // Chromium reports this layout notice as an error; it is harmless.
      if (/ResizeObserver loop/.test(event.message ?? '')) return;
      // An error nothing caught is a fault in the app, whatever it says.
      reportError(
        'That did not work.',
        event.error instanceof Error
          ? event.error
          : new TypeError(String(event.message || 'window error')),
      );
    };

    window.addEventListener('unhandledrejection', onUnhandledRejection);
    window.addEventListener('error', onWindowError);

    // The automatic backups stopped working (disk full, folder not
    // writable): say so until they work again.
    const stopWatchingBackups = window.electron?.appEvents?.onBackupStatus(
      (status) => {
        if (status.ok) {
          toast.dismiss(BACKUP_TOAST);
          toast.success(t('Automatic backups are working again.'), {
            position: toastPosition(),
          });
          return;
        }
        reportWarning(
          `${status.reason ?? ''} Results are still saved, but no safety copies are being made until this is fixed.`.trim(),
          'Automatic backup failed',
          { toastId: BACKUP_TOAST, ofPage: true },
        );
      },
    );

    const stopWatchingProblems =
      window.electron?.appEvents?.onProblem?.(reportBackground);
    window.electron?.appEvents?.listening?.();

    // A toast that closes by itself (a warning whose problem is also marked on
    // the page) waits while the keyboard is on it, as it does for the pointer.
    const onFocusIn = (event: FocusEvent) => {
      if ((event.target as Element | null)?.closest?.('.Toastify__toast')) {
        toast.pause();
      }
    };
    const onFocusOut = (event: FocusEvent) => {
      if ((event.target as Element | null)?.closest?.('.Toastify__toast')) {
        toast.play();
      }
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);

    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
      window.removeEventListener('error', onWindowError);
      stopWatchingBackups?.();
      stopWatchingProblems?.();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <PageChange />
        <a href="#main-content" className="skip-link" onClick={skipToMain}>
          {t('Skip to main content')}
        </a>
        <ErrorBoundary>
          <Tutorial mayOffer={mayOffer}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/event/:name" element={<EventPage />} />
              <Route
                path="/event/:eventName/heat-race"
                element={<HeatRacePage />}
              />
              <Route
                path="/event/:eventName/leaderboard"
                element={<LeaderboardPage />}
              />
            </Routes>
          </Tutorial>
        </ErrorBoundary>
        <ToastContainer
          // Default placement; each toast sets its own (userFeedback
          // toastPosition: bottom-right on the scoring screen).
          position="bottom-left"
          // At most four on screen; identical ones are merged (userFeedback).
          // Any more wait their turn instead of covering the page.
          limit={4}
          autoClose={5000}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          pauseOnFocusLoss
          draggable
          pauseOnHover
          closeButton={ToastClose}
        />
        <RecoveredNotice onDone={() => setMayOffer(true)} />
        <UsbCopyWatch />
        <ProblemReportHost />
        <ConfirmDialogHost />
      </Router>
    </QueryClientProvider>
  );
}

export default App;
