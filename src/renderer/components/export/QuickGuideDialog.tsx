import { useCallback } from 'react';
import ExportDialog from './ExportDialog';
import { OptionSection, SelectField } from './OptionFields';
import useDocumentPreview from '../../hooks/useDocumentPreview';
import useExportOptions from '../../hooks/useExportOptions';
import useExportRunner from '../../hooks/useExportRunner';
import type { ExportFormat, ExportJob } from '../../exports/exportActions';
import { buildQuickGuide } from '../../exports/quickGuide';
import type { ExportLanguage } from '../../exports/types';
import { t } from '../../../shared/i18n';
import { appLanguage } from '../../../shared/i18n/language';

const FORMATS: ExportFormat[] = ['pdf'];
const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'hr', label: 'Hrvatski' },
] as const;
const defaults = (): { language: ExportLanguage } => ({
  language: appLanguage(),
});
/** Its options are remembered as an event's are; it belongs to none. */
const NO_EVENT = 0;

/** "Quick guide to print": the one-page guide, previewed, printed or saved. */
export default function QuickGuideDialog({ onClose }: { onClose: () => void }) {
  const [{ language }, setOptions] = useExportOptions(
    NO_EVENT,
    'quick-guide',
    defaults,
  );
  const createJob = useCallback(
    (): ExportJob => ({
      buildDocument: (target) => buildQuickGuide(language, target),
    }),
    [language],
  );
  const preview = useDocumentPreview(
    useCallback(() => buildQuickGuide(language, 'screen'), [language]),
  );
  const { busy, saved, exportAs, print } = useExportRunner(
    'quick guide',
    createJob,
  );

  return (
    <ExportDialog
      title={t('Quick guide to print')}
      onClose={onClose}
      formats={FORMATS}
      output={{
        previewHtml: preview.html,
        orientation: preview.orientation,
        busy,
        saved,
        onExport: exportAs,
        onPrint: print,
      }}
    >
      <OptionSection title={t('Language')}>
        <SelectField<ExportLanguage>
          label={t('Language of the guide')}
          value={language}
          options={LANGUAGES}
          onChange={(next) => setOptions({ language: next })}
        />
      </OptionSection>
      <p className="export-hint">
        {t(
          'One page to keep beside the computer: how to start, score a race, take back a mistake, and what to do when something is stuck. At the bottom there is a line for the name and phone of who to call.',
        )}
      </p>
    </ExportDialog>
  );
}
