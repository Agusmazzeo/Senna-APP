import { detectPlateFormat, isValidPlate, normalizePlateInput } from '../plateUtils';

describe('detectPlateFormat', () => {
  // Old format
  it('detects old format without spaces', () => {
    expect(detectPlateFormat('NVZ087')).toBe('old');
  });
  it('detects old format with space', () => {
    expect(detectPlateFormat('NVZ 087')).toBe('old');
  });
  it('detects old format lowercase input', () => {
    expect(detectPlateFormat('nvz087')).toBe('old');
  });

  // Mercosur format
  it('detects mercosur format without spaces', () => {
    expect(detectPlateFormat('AB123CD')).toBe('mercosur');
  });
  it('detects mercosur format with spaces', () => {
    expect(detectPlateFormat('AB 123 CD')).toBe('mercosur');
  });

  // Invalid
  it('returns null for empty string', () => {
    expect(detectPlateFormat('')).toBeNull();
  });
  it('returns null for partial input', () => {
    expect(detectPlateFormat('AB12')).toBeNull();
  });
  it('returns null for all letters', () => {
    expect(detectPlateFormat('ABCDEF')).toBeNull();
  });
  it('returns null for wrong letter count in old', () => {
    expect(detectPlateFormat('AB123')).toBeNull(); // 2 letters + 3 digits — not valid
  });
  it('returns null for Mercosur with 1 trailing letter', () => {
    expect(detectPlateFormat('AB123C')).toBeNull();
  });
});

describe('isValidPlate', () => {
  it('returns true for valid old format', () => {
    expect(isValidPlate('NVZ087')).toBe(true);
  });
  it('returns true for valid Mercosur format', () => {
    expect(isValidPlate('AB123CD')).toBe(true);
  });
  it('returns false for empty', () => {
    expect(isValidPlate('')).toBe(false);
  });
  it('returns false for partial', () => {
    expect(isValidPlate('AB12')).toBe(false);
  });
});

describe('normalizePlateInput', () => {
  it('strips spaces', () => {
    expect(normalizePlateInput('AB 123 CD')).toBe('AB123CD');
  });
  it('uppercases', () => {
    expect(normalizePlateInput('ab123cd')).toBe('AB123CD');
  });
  it('strips non-alphanumeric', () => {
    expect(normalizePlateInput('AB-123-CD')).toBe('AB123CD');
  });
  it('limits to 7 chars', () => {
    expect(normalizePlateInput('AB123CDEXTRA')).toBe('AB123CD');
  });
  it('handles empty string', () => {
    expect(normalizePlateInput('')).toBe('');
  });
});
