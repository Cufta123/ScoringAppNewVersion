/** @jest-environment jsdom */
import { act, render, screen } from '@testing-library/react';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  keepAppLanguage,
  readAppLanguage,
} from '../main/functions/appLanguage';
import LanguageChoice from '../renderer/components/shared/LanguageChoice';
import nations from '../renderer/utils/nations';
import { appLanguage, setAppLanguage } from '../shared/i18n/language';

const mockSetLanguage = jest.fn();
jest.mock('../renderer/api/db', () => ({
  languageDB: { setLanguage: (language: string) => mockSetLanguage(language) },
}));

afterEach(() => act(() => setAppLanguage('en')));

describe('the language kept on this computer', () => {
  let folder = '';
  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'iom-language-'));
  });
  afterEach(() => fs.rmSync(folder, { recursive: true }));

  it('is the computer’s own until one is chosen', () => {
    expect(readAppLanguage(folder, 'hr-HR')).toBe('hr');
    expect(readAppLanguage(folder, 'de-DE')).toBe('en');
  });

  it('stays as chosen, whatever the computer’s is', async () => {
    await keepAppLanguage(folder, 'en');
    expect(readAppLanguage(folder, 'hr-HR')).toBe('en');
    await keepAppLanguage(folder, 'hr');
    expect(appLanguage()).toBe('hr');
    expect(readAppLanguage(folder, 'en-GB')).toBe('hr');
  });

  it('is the computer’s again when its file cannot be read', () => {
    ['{"lang', '{"language":"de"}', ''].forEach((text) => {
      fs.writeFileSync(path.join(folder, 'language.json'), text);
      expect(readAppLanguage(folder, 'hr')).toBe('hr');
    });
  });
});

describe('the choice of the language', () => {
  it('changes the words at once and is kept', async () => {
    render(<LanguageChoice />);
    expect(screen.getByRole('group', { name: 'Language' })).toBeTruthy();
    await act(async () => screen.getByText('Hrvatski').click());
    expect(screen.getByRole('group', { name: 'Jezik' })).toBeTruthy();
    expect(screen.getByText('Hrvatski').getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(mockSetLanguage).toHaveBeenCalledWith('hr');
  });
});

describe('the countries to choose from', () => {
  it('are the same ones in both languages, by name', () => {
    const codes = (language: 'en' | 'hr') =>
      nations(language)
        .map(({ code }) => code)
        .sort();
    expect(codes('hr')).toEqual(codes('en'));
    const names = nations('hr').map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'hr')));
    expect(names).toContain('Hrvatska');
  });
});
