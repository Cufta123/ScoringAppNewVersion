/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen } from './helpers/renderWithQuery';
import FormField from '../renderer/components/shared/FormField';
import SubmitButton from '../renderer/components/shared/SubmitButton';
import useFormFields from '../renderer/hooks/useFormFields';
import confirmDiscard from '../renderer/utils/confirmDiscard';
import { confirmAction } from '../renderer/utils/userFeedback';

jest.mock('../renderer/utils/userFeedback', () => ({
  confirmAction: jest.fn(),
}));

const sent = jest.fn();

/** Asks for a name and a country; both must be given. */
function Form() {
  const fields = useFormFields('t', ['name', 'country'] as const, () => ({
    name: '',
    country: '',
  }));
  return (
    <div ref={fields.formRef}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const { name, country } = fields.values;
          const refused = fields.refuse({
            name: name ? undefined : 'Enter the name.',
            country: country ? undefined : 'Pick the country.',
          });
          if (!refused) sent(fields.values);
        }}
      >
        <FormField form={fields} field="name" label="Name">
          <input type="text" maxLength={5} />
        </FormField>
        <FormField form={fields} field="country" label="Country" before="flag">
          <select>
            <option value="">Select…</option>
            <option value="CRO">Croatia</option>
          </select>
        </FormField>
        <SubmitButton busy={false} icon="fa-check">
          Save
        </SubmitButton>
      </form>
    </div>
  );
}

const save = () => fireEvent.click(screen.getByRole('button'));

describe('a form of FormField and useFormFields', () => {
  it('says each problem under its field and goes to the first', () => {
    render(<Form />);
    save();
    expect(sent).not.toHaveBeenCalled();
    const name = screen.getByLabelText('Name');
    expect(name).toHaveFocus();
    expect(name).toBeInvalid();
    expect(name).toHaveAccessibleDescription('Enter the name.');
    expect(screen.getByLabelText('Country')).toHaveAccessibleDescription(
      'Pick the country.',
    );
  });

  it('drops a problem once its field is changed, and only that one', () => {
    render(<Form />);
    save();
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Ana' },
    });
    expect(screen.queryByText('Enter the name.')).not.toBeInTheDocument();
    expect(screen.getByText('Pick the country.')).toBeInTheDocument();
    save();
    expect(screen.getByLabelText('Country')).toHaveFocus();

    fireEvent.change(screen.getByLabelText('Country'), {
      target: { value: 'CRO' },
    });
    save();
    expect(sent).toHaveBeenCalledWith({ name: 'Ana', country: 'CRO' });
  });

  it("keeps the control's own attributes", () => {
    render(<Form />);
    expect(screen.getByLabelText('Name')).toHaveAttribute('maxlength', '5');
  });
});

describe('SubmitButton', () => {
  it('is off and says what it does while busy', () => {
    render(
      <SubmitButton busy busyLabel="Sending…" icon="fa-check">
        Send
      </SubmitButton>,
    );
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
  });
});

describe('confirmDiscard', () => {
  it('asks with the answer that keeps the changes as Cancel', async () => {
    (confirmAction as jest.Mock).mockResolvedValue(true);
    await expect(confirmDiscard('Discard?')).resolves.toBe(true);
    expect(confirmAction).toHaveBeenCalledWith(
      'Discard?',
      'Discard unsaved changes',
      {
        confirmLabel: 'Discard changes',
        cancelLabel: 'Keep editing',
        confirmClassName: 'btn-danger',
      },
    );
  });
});
