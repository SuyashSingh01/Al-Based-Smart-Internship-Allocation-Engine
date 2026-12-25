/** Round to a fixed number of decimal places (undefined stays undefined). */
export function roundTo(value: number, digits: number): number;
export function roundTo(value: number | undefined, digits: number): number | undefined;
export function roundTo(value: number | undefined, digits: number): number | undefined {
  if (value === undefined) return undefined;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** numerator / denominator, or undefined when the denominator is 0. */
export function ratio(numerator: number, denominator: number): number | undefined {
  return denominator ? numerator / denominator : undefined;
}

/** Mean of the values, or undefined for an empty list. */
export function average(values: readonly number[]): number | undefined {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : undefined;
}

/** Count items per key. */
export function countBy<T>(items: readonly T[], key: (item: T) => string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(key(item), (counts.get(key(item)) ?? 0) + 1);
  return counts;
}
