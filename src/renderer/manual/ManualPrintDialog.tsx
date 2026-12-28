import { useCallback, useEffect, useMemo, useState } from 'react';
import ExportDialog from '../components/export/ExportDialog';
import { OptionSection, SelectField } from '../components/export/OptionFields';
import type { ExportFormat, ExportJob } from '../exports/exportActions';
import {
  buildManual,
  picturesIn,
  type ManualScope,
  type PictureData,
} from '../exports/manualDocument';
import useLanguage from '../hooks/useLanguage';
import { APP_LANGUAGES, type AppLanguage } from '../../shared/i18n/language';
import useDocumentPreview from '../hooks/useDocumentPreview';
import useExportRunner from '../hooks/useExportRunner';
import { reportError } from '../utils/userFeedback';
import { ALL_TOPICS } from './remembered';
import { loadPictures } from './pictureData';
import { t } from '../../shared/i18n';

const FORMATS: ExportFormat[] = ['pdf'];
const LANGUAGES = APP_LANGUAGES.map(({ id, label }) => ({
  value: id,
  label,
}));

const NO_PICTURES: PictureData = {};

/** The manual on paper: all of it, or from the topic that is open. */
export default function ManualPrintDialog({
  topicId,
  onClose,
}: {
  topicId: string;
  onClose: () => void;
}) {
  // Printed in another language, the app stays in its own.
  const [language, setLanguage] = useState(useLanguage());
  const [scope, setScope] = useState<ManualScope>('chapter');
  const [loaded, setLoaded] = useState<
    Partial<Record<AppLanguage, PictureData>>
  >({});
  const pictures = loaded[language] ?? NO_PICTURES;
  const { chapter, topic } = ALL_TOPICS.find(
    (one) => one.topic.id === topicId,
  )!;

  const needed = useMemo(() => picturesIn(scope, topicId), [scope, topicId]);
  const isReady = needed.every((name) => pictures[name]);
  useEffect(() => {
    let gone = false;
    loadPictures(needed, language)
      .then((read) => {
        if (gone) return;
        setLoaded((had) => ({
          ...had,
          [language]: { ...had[language], ...read },
        }));
      })
      .catch((error) => {
        reportError('The pictures of the manual could not be read.', error);
      });
    return () => {
      gone = true;
    };
  }, [needed, language]);

  const choice = useMemo(
    () => ({ scope, topicId, language, pictures }),
    [scope, topicId, language, pictures],
  );
  const createJob = useCallback(
    (): ExportJob => ({
      buildDocument: (target) => buildManual(choice, target),
    }),
    [choice],
  );
  const preview = useDocumentPreview(
    useCallback(() => buildManual(choice, 'screen'), [choice]),
  );
  const { busy, saved, exportAs, print } = useExportRunner(
    'user manual',
    createJob,
  );

  return (
    <ExportDialog
      title={t('Print the manual')}
      onClose={onClose}
      formats={FORMATS}
      output={{
        previewHtml: preview.html,
        orientation: preview.orientation,
        busy: busy || !isReady,
        saved,
        onExport: exportAs,
        onPrint: print,
      }}
    >
      <OptionSection title={t('Print')}>
        <SelectField<ManualScope>
          label={t('How much')}
          value={scope}
          options={[
            {
              value: 'topic',
              label: t('This page: {title}', { title: topic.title[language] }),
            },
            {
              value: 'chapter',
              label: t('This chapter: {title}', {
                title: chapter.title[language],
              }),
            },
            { value: 'all', label: t('The whole manual') },
          ]}
          onChange={setScope}
        />
        <SelectField<AppLanguage>
          label={t('Language of the manual')}
          value={language}
          options={LANGUAGES}
          onChange={setLanguage}
        />
      </OptionSection>
      <p className="export-hint">
        {t(
          'For one page to keep beside the computer, use Help, then Quick guide to print.',
        )}
      </p>
    </ExportDialog>
  );
}
