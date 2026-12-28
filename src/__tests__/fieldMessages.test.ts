/** @jest-environment jsdom */
import startFieldMessages from '../renderer/utils/fieldMessages';
import { setAppLanguage } from '../shared/i18n/language';

describe('what a field says when it is wrong', () => {
  let stop = () => {};
  beforeEach(() => {
    document.body.innerHTML = `<form>
      <input id="name" required />
      <select id="country" required><option value="">-</option><option>CRO</option></select>
      <input id="end" type="date" min="2026-06-10" value="2026-06-08" />
      <button type="submit">Add</button></form>`;
    stop = startFieldMessages(document);
  });
  afterEach(() => {
    stop();
    setAppLanguage('en');
  });
  const field = (id: string) =>
    document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
  const messages = () => {
    document.querySelector('form')!.checkValidity();
    return ['name', 'country', 'end'].map((id) => field(id).validationMessage);
  };

  it('says it in the language of the app', () => {
    expect(messages()).toEqual([
      'Fill this in.',
      'Choose one from the list.',
      'This must be 10.06.2026 or later.',
    ]);
    setAppLanguage('hr');
    expect(messages()).toEqual([
      'Ovo treba ispuniti.',
      'Odaberi nešto s popisa.',
      'Najraniji mogući datum je 10.06.2026.',
    ]);
  });

  it('does not hold up a form that has been put right', () => {
    messages();
    // Another field put it right: the first day is now earlier.
    field('end').setAttribute('min', '2026-06-01');
    field('name').value = 'Ana';
    field('country').value = 'CRO';
    document.querySelector('button')!.addEventListener('click', (event) => {
      event.preventDefault();
    });
    document.querySelector('button')!.click();
    expect(document.querySelector('form')!.checkValidity()).toBe(true);
  });
});
