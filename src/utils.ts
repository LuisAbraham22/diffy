/**
 * Clamps an index to valid bounds for an array of the given length.
 * Returns 0 if length <= 0, otherwise clamps to [0, length - 1].
 */
export function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return Math.min(Math.max(index, 0), length - 1);
}
