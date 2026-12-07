// The star count scripts/sync-repo.mjs wrote for this build. Globbed rather than imported, so a
// checkout that has not synced yet still builds, without a count.
const data = import.meta.glob<{ stars: number | null }>('../data/repo.json', {
  import: 'default',
  eager: true
});

const stars = Object.values(data)[0]?.stars ?? null;

/** The count as GitHub shortens it, such as 1.2k, or undefined when the build has none. */
export const starCount =
  stars === null ? undefined : new Intl.NumberFormat('en', { notation: 'compact' }).format(stars);
