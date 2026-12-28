import type { ReactNode } from 'react';
import { t } from '../../../shared/i18n';

interface LeaderboardToolbarProps {
  finalSeriesStarted: boolean;
  editMode: boolean;
  /** True while a save is in flight — disables the Save button and shows progress. */
  saving?: boolean;
  compareMode: boolean;
  /** Disables the edit toggle, e.g. while the final series has no scored
   * races yet (there would be nothing editable on screen). */
  editDisabled?: boolean;
  onToggleEdit: () => void;
  /** Starts an edit of the qualifying results (Final Series started). */
  onEditQualifying: () => void;
  onSave: () => void;
  onToggleCompare: () => void;
  /** Opens the export dialog. */
  onExport: () => void;
  /** "Find a boat", in a long table that is not being edited. */
  find?: ReactNode;
}

/**
 * The leaderboard's section title and actions. Viewing: Edit results (Edit
 * final and Edit qualifying once the Final Series has started), Compare and Export…, all secondary. Editing: only Cancel editing and the
 * green Save changes (Compare and Export read the saved results, so they
 * are hidden until the edit is saved or cancelled, not shown greyed out).
 */
function LeaderboardToolbar({
  finalSeriesStarted,
  editMode,
  saving = false,
  compareMode,
  editDisabled = false,
  onToggleEdit,
  onEditQualifying,
  onSave,
  onToggleCompare,
  onExport,
  find = null,
}: LeaderboardToolbarProps) {
  return (
    <div className="leaderboard-toolbar">
      <h2 className="sr-only">
        {finalSeriesStarted ? t('Results') : t('Leaderboard')}
      </h2>

      <div className="leaderboard-toolbar-actions">
        {editMode ? (
          <>
            <button
              type="button"
              className="btn-outline"
              onClick={onToggleEdit}
              disabled={saving}
            >
              <i className="fa fa-xmark" aria-hidden="true" />
              {t('Cancel editing')}
            </button>
            <button
              type="button"
              className="btn-success"
              onClick={onSave}
              disabled={saving}
              aria-busy={saving}
            >
              <i
                className={`fa ${saving ? 'fa-spinner fa-spin' : 'fa-save'}`}
                aria-hidden="true"
              />
              {saving ? t('Saving…') : t('Save changes')}
            </button>
          </>
        ) : (
          <>
            {find}
            <button
              type="button"
              className="btn-outline"
              onClick={onToggleEdit}
              disabled={editDisabled}
              title={
                editDisabled
                  ? t(
                      'Final results can be edited after the first final race is scored.',
                    )
                  : undefined
              }
            >
              <i className="fa fa-pen-to-square" aria-hidden="true" />
              {finalSeriesStarted ? t('Edit final') : t('Edit results')}
            </button>
            {finalSeriesStarted && (
              <button
                type="button"
                className="btn-outline"
                onClick={onEditQualifying}
                title={t(
                  'Correct a qualifying race, for example after a protest. The fleets stay as they are.',
                )}
              >
                <i className="fa fa-pen-to-square" aria-hidden="true" />
                {t('Edit qualifying')}
              </button>
            )}
            <button
              type="button"
              className="btn-outline"
              onClick={onToggleCompare}
              aria-pressed={compareMode}
            >
              <i
                className={`fa ${compareMode ? 'fa-xmark' : 'fa-right-left'}`}
                aria-hidden="true"
              />
              {compareMode ? t('Exit compare') : t('Compare')}
            </button>
            <button type="button" className="btn-outline" onClick={onExport}>
              <i className="fa fa-file-export" aria-hidden="true" />
              {t('Export…')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default LeaderboardToolbar;
