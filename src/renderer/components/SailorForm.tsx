import React, { useState } from 'react';
import Autosuggest from 'react-autosuggest';
import { useQuery } from '@tanstack/react-query';
import {
  confirmAction,
  reportError,
  reportInfo,
  reportWarning,
  getErrorMessage,
} from '../utils/userFeedback';

import SubmitButton from './shared/SubmitButton';
import nations from '../utils/nations';
import { typedSail } from '../../shared/boatKeys';
import { SUBGROUP_OPTIONS } from '../../shared/subgroups';
import { sailorDB } from '../api/db';
import { queries, useReportQueryError } from '../api/queries';
import { useWrite } from '../api/writes';
import useLateEntryQuestion, {
  lateEntryMessage,
} from '../hooks/useLateEntryQuestion';
import type { ClubRow } from '../types';
import { say, t } from '../../shared/i18n';

interface SailorFormProps {
  eventId: number;
}

function SailorForm({ eventId }: SailorFormProps) {
  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [subgroup, setSubgroup] = useState('');
  const [club, setClub] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('');
  const [sailNumber, setSailNumber] = useState('');
  const [model, setModel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  /** What was added last, said beside the button until the next one. */
  const [added, setAdded] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<ClubRow[]>([]);
  const nameInputRef = React.useRef<HTMLInputElement>(null);

  const clubsQuery = useQuery(queries.clubs());
  useReportQueryError(clubsQuery, 'Could not load clubs.');
  const clubs = clubsQuery.data ?? [];
  const { ask: askLateEntry, dialog: lateEntryDialog } = useLateEntryQuestion();

  // Everything is read again: a new club or boat shows up on file, and a
  // sailor already on file gets the club, subgroup and model typed now in
  // every event she sailed (one record each).
  const enterSailor = useWrite(
    (...args: Parameters<typeof sailorDB.enterSailorInEvent>) =>
      sailorDB.enterSailorInEvent(...args),
    'everything',
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Guard against a second submission while the first is still in flight.
    // handleSubmit chains several sequential DB round-trips, so without this a
    // fast double-click (or a slow IPC/SQLite response) can run the handler
    // twice and pile up duplicate club/boat rows.
    if (submitting) return;

    // Stray spaces typed around a name or club must not make a second sailor
    // or club ("Ana " is not "Ana"), and a field of spaces is still empty.
    const firstName = name.trim();
    const lastName = surname.trim();
    const clubName = club.trim();
    if (!firstName || !lastName || !clubName) {
      reportWarning(
        'First name, surname and club cannot be empty or only spaces.',
        'Missing information',
      );
      return;
    }

    const selectedSubgroup = SUBGROUP_OPTIONS.find(
      (option) => option.value === subgroup,
    );
    if (!selectedSubgroup) {
      reportWarning('Please select a subgroup.', 'Missing information');
      return;
    }

    const typed = typedSail(sailNumber, selectedCountry);
    if (typed.problem) {
      reportWarning(typed.problem, 'Check the sail number');
      return;
    }

    setSubmitting(true);
    setAdded(null);
    try {
      // One call: club, sailor, boat and entry are written together or not
      // at all (main/functions/sailorEntry.ts). It writes nothing when the
      // boat is registered to someone else; then we ask and call again.
      const entry = {
        name: firstName,
        surname: lastName,
        clubName,
        country: selectedCountry,
        sailNumber: typed.sail,
        model: model.trim(),
        categoryId: selectedSubgroup.categoryId,
      };
      const options: { useRegisteredSailor?: boolean } = {};
      let registered: string | null = null;
      let lateMessage: string | undefined;
      let outcome;
      try {
        outcome = await enterSailor(entry, eventId);
        if (outcome.status === 'ownerConflict') {
          const typedName = `${firstName} ${lastName}`;
          const proceed = await confirmAction(
            `Sail ${entry.sailNumber} (${selectedCountry}) is already registered to ` +
              `${outcome.ownerName}. If you add it now, this entry will be scored under ` +
              `${outcome.ownerName}, not ${typedName}.\n\n` +
              `Choose "Use existing sailor" to enter ${outcome.ownerName}, or Cancel to ` +
              `correct the sail number or country.`,
            'Sail number already in use',
            { confirmLabel: 'Use existing sailor', cancelLabel: 'Cancel' },
          );
          if (!proceed) return;
          registered = outcome.ownerName;
          options.useRegisteredSailor = true;
          outcome = await enterSailor(entry, eventId, options);
        }
        // A race is scored already: where she sails, and what she scores in
        // the races she missed. Cancel leaves the form as typed.
        if (outcome.status === 'racingStarted') {
          const { lateEntry: question } = outcome;
          const choice = await askLateEntry(
            `${entry.country} ${entry.sailNumber}`,
            registered ?? `${firstName} ${lastName}`,
            question,
          );
          if (!choice) return;
          outcome = await enterSailor(entry, eventId, {
            ...options,
            lateEntry: choice,
          });
          lateMessage = lateEntryMessage(question, choice);
        }
      } catch (error) {
        const message = getErrorMessage(error);
        const reason = message.match(/Sail .* is already entered[^.]*\./);
        if (reason) {
          reportWarning(reason[0], 'Already entered');
        } else {
          reportError('Could not add the sailor and boat.', error);
        }
        return;
      }

      if (outcome.status === 'alreadyEntered') {
        reportInfo(
          `Sail ${entry.sailNumber} (${selectedCountry}) is already registered in this event.`,
          'Already registered',
        );
        return;
      }

      // Clear only the per-sailor fields. Country and Club are intentionally
      // retained: rosters are usually entered club-by-club / nation-by-nation,
      // so keeping them saves re-selecting the same values for every sailor.
      setName('');
      setSurname('');
      setSubgroup('');
      setSailNumber('');
      setModel('');
      // Return focus to the first field so the next sailor can be typed straight
      // away without reaching for the mouse.
      nameInputRef.current?.focus();

      const who = registered ?? `${firstName} ${lastName}`;
      setAdded(
        [
          t('{boat} added.', {
            boat: `${entry.country} ${entry.sailNumber} ${who}`,
          }),
          say(lateMessage ?? ''),
        ]
          .filter(Boolean)
          .join(' '),
      );
    } catch (error) {
      reportError('Could not add the sailor and boat.', error);
    } finally {
      setSubmitting(false);
    }
  };
  const getSuggestions = (value: string): ClubRow[] => {
    const inputValue = value.trim().toLowerCase();
    const inputLength = inputValue.length;

    return inputLength === 0
      ? []
      : clubs.filter(
          (c) => c.club_name.toLowerCase().slice(0, inputLength) === inputValue,
        );
  };

  const getSuggestionValue = (suggestion: ClubRow): string =>
    suggestion.club_name;

  const renderSuggestion = (suggestion: ClubRow) => (
    <div>
      {suggestion.club_name} ({suggestion.country})
    </div>
  );

  const onClubChange = (
    _event: React.FormEvent<HTMLElement>,
    { newValue }: { newValue: string },
  ) => {
    setClub(newValue);
  };
  return (
    <div>
      {lateEntryDialog}
      <form onSubmit={handleSubmit}>
        {/* Row 1: who. Row 2: the boat. Tab order: first name, surname,
              club, sail number, country, subgroup, boat model. */}
        <div className="sailor-form-grid">
          <div className="sailor-form-field">
            <label htmlFor="sf-name">{t('First name')}</label>
            <input
              id="sf-name"
              ref={nameInputRef}
              type="text"
              placeholder={t('e.g. {example}', { example: 'Ivan' })}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="sailor-form-field">
            <label htmlFor="sf-surname">{t('Surname')}</label>
            <input
              id="sf-surname"
              type="text"
              placeholder={t('e.g. {example}', { example: 'Horvat' })}
              value={surname}
              onChange={(e) => setSurname(e.target.value)}
              required
            />
          </div>
          <div className="sailor-form-field">
            <label htmlFor="sf-club">{t('Club')}</label>
            <Autosuggest
              suggestions={suggestions}
              onSuggestionsFetchRequested={({ value }) =>
                setSuggestions(getSuggestions(value))
              }
              onSuggestionsClearRequested={() => setSuggestions([])}
              getSuggestionValue={getSuggestionValue}
              renderSuggestion={renderSuggestion}
              inputProps={{
                id: 'sf-club',
                placeholder: t('e.g. JK Opatija'),
                value: club,
                onChange: onClubChange,
                required: true,
                className: 'autosuggest-input',
              }}
              theme={{
                container: 'autosuggest-container',
                input: 'autosuggest-input',
                suggestionsContainer: 'autosuggest-suggestions-container',
                suggestionsContainerOpen:
                  'autosuggest-suggestions-container--open',
                suggestionsList: 'autosuggest-suggestions-list',
                suggestion: 'autosuggest-suggestion',
                suggestionHighlighted: 'autosuggest-suggestion--highlighted',
              }}
            />
          </div>
          <div className="sailor-form-field sailor-form-field--quarter">
            <label htmlFor="sf-sail">{t('Sail number')}</label>
            <input
              id="sf-sail"
              type="text"
              placeholder={t('e.g. {example}', { example: '112' })}
              value={sailNumber}
              onChange={(e) => setSailNumber(e.target.value)}
              required
            />
          </div>
          <div className="sailor-form-field sailor-form-field--quarter">
            <label htmlFor="sf-country">{t('Country')}</label>
            <select
              id="sf-country"
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              required
            >
              <option value="" disabled>
                {t('Choose…')}
              </option>
              {nations().map(({ code, name: nation }) => (
                <option key={code} value={code}>
                  {nation} ({code})
                </option>
              ))}
            </select>
          </div>
          <div className="sailor-form-field sailor-form-field--quarter">
            <label htmlFor="sf-subgroup">{t('Subgroup')}</label>
            <select
              id="sf-subgroup"
              value={subgroup}
              onChange={(e) => setSubgroup(e.target.value)}
              required
            >
              <option value="" disabled>
                {t('Choose…')}
              </option>
              {SUBGROUP_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.label)}
                </option>
              ))}
            </select>
          </div>
          <div className="sailor-form-field sailor-form-field--quarter">
            <label htmlFor="sf-model">{t('Boat model')}</label>
            <input
              id="sf-model"
              type="text"
              placeholder={t('e.g. {example}', { example: 'IOM' })}
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
          </div>
        </div>
        <div className="sailor-form-actions">
          <SubmitButton busy={submitting} icon="fa-plus">
            {t('Add sailor')}
          </SubmitButton>
          {/* Not a message at the foot of the screen: that lay on the button
              when the form is on the left. It stays until the next one, so the
              last boat of the pile of entry forms is always known. */}
          <span role="status" className="sailor-form-added">
            {added && (
              <>
                <i className="fa fa-check" aria-hidden="true" /> {added}
              </>
            )}
          </span>
        </div>
      </form>
    </div>
  );
}

export default SailorForm;
