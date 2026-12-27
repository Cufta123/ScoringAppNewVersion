/** @jest-environment jsdom */
import IOC_NATIONS, { FORMER_LETTERS } from '../renderer/constants/iocNations';
import flagImages from '../renderer/exports/flags';
import { getFlagCode } from '../renderer/utils/leaderboardUtils';
import { csvRowProblems } from '../renderer/utils/sailorCsv';

/** The National Sail Letters table of RRS 2025-2028, Appendix G. */
const APPENDIX_G = `
  AHO ALG AND ANG ANT ARG ARM ARU ASA AUS AUT AZE BAH BAR BEL BER BIZ BLR BRA
  BRN BUL CAN CAY CHI CHN COK COL CRO CUB CYP CZE DEN DJI DOM ECU EGY ESA ESP
  EST FIJ FIN FRA GBR GEO GER GRE GRN GUA GUM HKG HUN INA IND IRL ISL ISR ISV
  ITA IVB JAM JPN KAZ KEN KGZ KOR KOS KSA KUW LAT LBA LCA LIB LIE LTU LUX MAD
  MAR MAS MDA MEX MKD MLT MNE MON MOZ MRI MYA NAM NCA NED NGR NOR NZL OMA PAK
  PAN PAR PER PHI PLE PNG POL POR PRK PUR QAT ROU RSA RUS SAM SEN SEY SGP SLO
  SMR SRB SRI SUD SUI SVK SWE TAH TAN THA TPE TTO TUN TUR UAE UGA UKR URU USA
  VAN VEN VIE VIN ZIM
`
  .trim()
  .split(/\s+/);

describe('the national letters', () => {
  it('has every letters of the National Sail Letters table (RRS G)', () => {
    expect(APPENDIX_G).toHaveLength(138);
    expect(APPENDIX_G.filter((code) => !IOC_NATIONS[code])).toEqual([]);
  });

  it('lists a nation once, and has a flag for the ones added', () => {
    const names = Object.values(IOC_NATIONS).map((nation) => nation.name);
    expect(new Set(names).size).toBe(names.length);
    const added = ['IVB', 'KOS', 'SGP', 'TAH', 'TTO'];
    expect(Object.keys(flagImages(added)).sort()).toEqual(added);
  });

  it('keeps the flag of an entry saved with the former letters', () => {
    expect(getFlagCode('SIN')).toBe('SG');
    expect(getFlagCode('TRI')).toBe('TT');
    Object.keys(FORMER_LETTERS).forEach((code) =>
      expect(IOC_NATIONS[code]).toBeUndefined(),
    );
  });

  it('tells an import with the former letters the right ones', () => {
    expect(
      csvRowProblems([
        { line: 2, row: { country: 'SIN', sail_number: '12' } },
        { line: 3, row: { country: 'SGP', sail_number: '13' } },
      ]),
    ).toEqual([
      'Line 2 of the file: "SIN" is not an IOC country code (use SGP).',
    ]);
  });
});
