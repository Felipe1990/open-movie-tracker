/**
 * The app grades titles on a three-step scale: Like, Meh, Dislike.
 *
 * Storage stays numeric (`rating` on a watched entry, 0.5–5), so backups,
 * Letterboxd export and the stats math keep working:
 * - a grade chosen in the app is stored as Dislike = 1, Meh = 3, Like = 5;
 * - older half-star ratings (e.g. from a Letterboxd import) are bucketed when
 *   read: 4 and up is Like, 2.5–3.5 is Meh, 2 and below is Dislike.
 *
 * The old separate "liked" heart is merged into Like: a hearted entry counts
 * as Like whatever its stars, and choosing Like sets `liked: true`
 * (anything else sets it to false).
 */

export type Grade = 'like' | 'meh' | 'dislike';

/** Display order, best first. */
export const GRADES: readonly Grade[] = ['like', 'meh', 'dislike'];

/** Numeric value stored in `rating` for a grade chosen in the app. */
export const GRADE_RATING: Readonly<Record<Grade, number>> = {
  dislike: 1,
  meh: 3,
  like: 5,
};

export const GRADE_LABEL: Readonly<Record<Grade, string>> = {
  like: 'Like',
  meh: 'Meh',
  dislike: 'Dislike',
};

/** Ionicons names (filled variants also exist without `-outline`). */
export const GRADE_ICON: Readonly<Record<Grade, string>> = {
  like: 'thumbs-up-outline',
  meh: 'remove-circle-outline',
  dislike: 'thumbs-down-outline',
};

/** Buckets a 0.5–5 rating (or an average of ratings) into a grade. */
export function ratingToGrade(rating: number | null | undefined): Grade | null {
  if (rating === null || rating === undefined || isNaN(rating) || rating <= 0) {
    return null;
  }
  if (rating >= 4) {
    return 'like';
  }
  if (rating >= 2.5) {
    return 'meh';
  }
  return 'dislike';
}

/** The grade of a watched entry: a heart means Like, otherwise its rating. */
export function gradeOf(entry: {
  rating?: number | null;
  liked?: boolean | null;
} | null | undefined): Grade | null {
  if (!entry) {
    return null;
  }
  if (entry.liked) {
    return 'like';
  }
  return ratingToGrade(entry.rating);
}

/** The `rating` and `liked` values to store for a grade chosen in the app. */
export function gradeToEntryFields(grade: Grade | null): {
  rating: number | null;
  liked: boolean;
} {
  return {
    rating: grade ? GRADE_RATING[grade] : null,
    liked: grade === 'like',
  };
}
