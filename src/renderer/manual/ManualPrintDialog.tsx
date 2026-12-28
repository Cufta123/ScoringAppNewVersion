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
import {
  GUIDE_LANGUAGES,
  setGuideLanguage,
  useGuideLanguage,
  type GuideLanguage,
} from '../guide/language';
import useDocumentPreview from '../hooks/useDocumentPreview';
import useExportRunner from '../hooks/useExportRunner';
import { reportError } from '../utils/userFeedback';
import { ALL_TOPICS } from './remembered';
import { loadPictures } from './pictureData';

const FORMATS: ExportFormat[] = ['pdf'];
const LANGUAGES = GUIDE_LANGUAGES.map(({ id, label }) => ({
  value: id,
  label,
}));

/** The manual on paper: all of it, or from the topic that is open. */
export default function ManualPrintDialog({
  topicId,
  onClose,
}: {
  topicId: string;
  onClose: () => void;
}) {
  const language = useGuideLanguage();
  const [scope, setScope] = useState<ManualScope>('chapter');
  const [pictures, setPictures] = useState<PictureData>({});
  const { chapter, topic } = ALL_TOPICS.find(
    (one) => one.topic.id === topicId,
  )!;

  const needed = useMemo(() => picturesIn(scope, topicId), [scope, topicId]);
  const isReady = needed.every((name) => pictures[name]);
  useEffect(() => {
    let gone = false;
    loadPictures(needed)
      .then((loaded) => {
        if (!gone) setPictures((had) => ({ ...had, ...loaded }));
      })
      .catch((error) => {
        reportError('The pictures of the manual could not be read.', error);
      });
    return () => {
      gone = true;
    };
  }, [needed]);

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
      title="Print the manual"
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
      <OptionSection title="Print">
        <SelectField<ManualScope>
          label="How much"
          value={scope}
          options={[
            { value: 'topic', label: `This page: ${topic.title[language]}` },
            {
              value: 'chapter',
              label: `This chapter: ${chapter.title[language]}`,
            },
            { value: 'all', label: 'The whole manual' },
          ]}
          onChange={setScope}
        />
        <SelectField<GuideLanguage>
          label="Language of the manual"
          value={language}
          options={LANGUAGES}
          onChange={setGuideLanguage}
        />
      </OptionSection>
      <p className="export-hint">
        For one page to keep beside the computer, use Help, then Quick guide to
        print.
      </p>
    </ExportDialog>
  );
}
