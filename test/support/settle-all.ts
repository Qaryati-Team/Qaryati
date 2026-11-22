/**
 * Throws nothing for no failures, the failure itself for one, and an
 * AggregateError for several, keeping the given order (the original failure
 * first when there is one).
 */
export function throwCollected(failures: unknown[], message: string): void {
  if (failures.length === 1) throw failures[0];
  if (failures.length > 1) throw new AggregateError(failures, message);
}

/**
 * Like Promise.all, but never settles while any sibling is still running:
 * every operation settles first, then the failures are reported in input
 * order (unchanged when there is exactly one). Use it for concurrent database
 * work, so no sibling can outlive the test that started it.
 */
export async function settleAll<T>(
  operations: readonly Promise<T>[],
  message: string,
): Promise<T[]> {
  const outcomes = await Promise.allSettled(operations);
  throwCollected(
    outcomes.flatMap((outcome) =>
      outcome.status === 'rejected' ? [outcome.reason] : [],
    ),
    message,
  );
  return outcomes.map(
    (outcome) => (outcome as PromiseFulfilledResult<T>).value,
  );
}
