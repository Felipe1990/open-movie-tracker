import { GRADE_RATING, gradeOf, gradeToEntryFields, ratingToGrade } from './grade';

describe('grade', () => {
  it('buckets half-star ratings into Like / Meh / Dislike', () => {
    expect(ratingToGrade(5)).toBe('like');
    expect(ratingToGrade(4)).toBe('like');
    expect(ratingToGrade(3.5)).toBe('meh');
    expect(ratingToGrade(2.5)).toBe('meh');
    expect(ratingToGrade(2)).toBe('dislike');
    expect(ratingToGrade(0.5)).toBe('dislike');
  });

  it('treats missing or invalid ratings as ungraded', () => {
    expect(ratingToGrade(null)).toBeNull();
    expect(ratingToGrade(undefined)).toBeNull();
    expect(ratingToGrade(0)).toBeNull();
    expect(ratingToGrade(NaN)).toBeNull();
  });

  it('maps the stored values of each grade back to the same grade', () => {
    expect(ratingToGrade(GRADE_RATING.like)).toBe('like');
    expect(ratingToGrade(GRADE_RATING.meh)).toBe('meh');
    expect(ratingToGrade(GRADE_RATING.dislike)).toBe('dislike');
  });

  it('counts a hearted entry as Like whatever its rating', () => {
    expect(gradeOf({ rating: 2, liked: true })).toBe('like');
    expect(gradeOf({ rating: null, liked: true })).toBe('like');
    expect(gradeOf({ rating: 3, liked: false })).toBe('meh');
    expect(gradeOf({ rating: null, liked: false })).toBeNull();
    expect(gradeOf(null)).toBeNull();
  });

  it('stores a chosen grade as rating plus a matching liked flag', () => {
    expect(gradeToEntryFields('like')).toEqual({ rating: 5, liked: true });
    expect(gradeToEntryFields('meh')).toEqual({ rating: 3, liked: false });
    expect(gradeToEntryFields('dislike')).toEqual({ rating: 1, liked: false });
    expect(gradeToEntryFields(null)).toEqual({ rating: null, liked: false });
  });

  it('round-trips through the stored fields', () => {
    (['like', 'meh', 'dislike'] as const).forEach((g) => {
      expect(gradeOf(gradeToEntryFields(g))).toBe(g);
    });
  });
});
