import { describe, expect, it } from 'vitest';
import { getSurah, SURAHS } from './surahs';

describe('SURAHS', () => {
  it('contains all 114 surahs numbered 1..114', () => {
    expect(SURAHS).toHaveLength(114);
    expect(SURAHS.map((s) => s.number)).toEqual(
      Array.from({ length: 114 }, (_, i) => i + 1),
    );
  });

  it('has a total of 6236 ayahs', () => {
    const total = SURAHS.reduce((sum, surah) => sum + surah.ayahCount, 0);
    expect(total).toBe(6236);
  });

  it('has 286 ayahs in Al-Baqarah', () => {
    const baqarah = getSurah(2);
    expect(baqarah).toBeDefined();
    expect(baqarah?.nameEnglish).toBe('Al-Baqarah');
    expect(baqarah?.ayahCount).toBe(286);
  });

  it('has valid names and positive ayah counts for every surah', () => {
    for (const surah of SURAHS) {
      expect(surah.nameArabic.trim().length).toBeGreaterThan(0);
      expect(surah.nameEnglish.trim().length).toBeGreaterThan(0);
      expect(surah.ayahCount).toBeGreaterThan(0);
    }
  });
});
