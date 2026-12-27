/** @jest-environment jsdom */
import './helpers/jsdomGlobals';
import '@testing-library/jest-dom';
import React from 'react';
import { TextDecoder as NodeTextDecoder } from 'util';
import { fireEvent, render, screen, waitFor } from './helpers/renderWithQuery';
import SailorImport from '../renderer/components/SailorImport';
import { sailorDB } from '../renderer/api/db';

jest.mock('../renderer/api/db', () => ({
  sailorDB: {
    importSailors: jest.fn(),
    previewSailorImport: jest.fn(async () => ({ conflicts: [] })),
  },
}));

const HEADER = 'name,surname,sail_number,country,club_name,category_name\n';

const choose = (content: string | Uint8Array | Blob) => {
  const input = screen.getByLabelText('Choose sailors CSV file');
  fireEvent.change(input, {
    target: { files: [new File([content as never], 'prijave.csv')] },
  });
};

beforeAll(() => {
  // jsdom's own bytes are of another realm than Node's decoder expects.
  Object.assign(global, {
    TextDecoder: class extends NodeTextDecoder {
      decode(bytes?: any) {
        return super.decode(Buffer.from(bytes));
      }
    },
  });
});
beforeEach(() => {
  jest.clearAllMocks();
  render(<SailorImport eventId={1} />);
});

describe('SailorImport', () => {
  it('keeps č ć š đ ž of a file saved by Excel (Windows-1250)', async () => {
    const row = Buffer.concat([
      Buffer.from(`${HEADER}Ana,Luk`),
      Buffer.from([0x9a]), // š
      Buffer.from('i'),
      Buffer.from([0xe6]), // ć
      Buffer.from(',7,CRO,JK Split,M\n'),
    ]);
    choose(new Uint8Array(row));
    expect(await screen.findByText('Lukšić')).toBeInTheDocument();
  });

  it('reads UTF-8 as before', async () => {
    choose(`${HEADER}Ana,Lukšić,7,CRO,JK Split,M\n`);
    expect(await screen.findByText('Lukšić')).toBeInTheDocument();
  });

  it('refuses countries, sail numbers and subgroups the form would not take', async () => {
    choose(
      `${HEADER}Ana,A,7,Croatia,JK,M\nIva,B,SLO 8,SLO,JK,\nEva,C,9,cro,JK,Masters\n`,
    );
    expect(
      await screen.findByText(/Line 2 .*"Croatia".*use CRO/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Line 3 .*"8", not "SLO 8"/)).toBeInTheDocument();
    expect(screen.getByText(/Line 4 .*"Masters" is not/)).toBeInTheDocument();
    expect(sailorDB.previewSailorImport).not.toHaveBeenCalled();
  });

  it('accepts its own template', async () => {
    let template: Blob | undefined;
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => {
        template = blob;
        return 'blob:x';
      },
      revokeObjectURL: () => {},
    });
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    fireEvent.click(screen.getByLabelText('Download CSV template'));
    click.mockRestore();
    choose(template as Blob);
    await waitFor(() =>
      expect(sailorDB.previewSailorImport).toHaveBeenCalled(),
    );
  });
});
