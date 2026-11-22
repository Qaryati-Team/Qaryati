import type { SchemaOwnership } from './owned-test-schema';

/** One labelled teardown action. */
export interface CleanupStep {
  readonly label: string;
  readonly run: () => unknown;
}

/** A step, or `undefined` (skipped) when its resource was never set up. */
export function step(
  label: string,
  run: () => unknown,
  when = true,
): CleanupStep | undefined {
  return when ? { label, run } : undefined;
}

export interface CleanupFailure {
  readonly label: string;
  readonly error: unknown;
}

/** Every failed cleanup step; `errors` keeps the original error objects. */
export class CleanupError extends AggregateError {
  constructor(readonly failures: readonly CleanupFailure[]) {
    super(
      failures.map((failure) => failure.error),
      `Integration cleanup failed: ${failures
        .map(({ label, error }) => `${label} (${describe(error)})`)
        .join('; ')}`,
    );
    this.name = 'CleanupError';
  }
}

/**
 * Runs every defined step in order, awaiting each one. A failing step (thrown
 * or rejected) never prevents the remaining steps; afterwards all failures are
 * reported together, so cleanup problems are neither skipped nor swallowed.
 * Jest reports an afterAll error separately, so the original test or
 * beforeAll failure stays visible.
 */
export async function runCleanup(
  steps: readonly (CleanupStep | undefined)[],
): Promise<void> {
  const failures: CleanupFailure[] = [];
  for (const cleanup of steps) {
    if (!cleanup) continue;
    try {
      await cleanup.run();
    } catch (error) {
      failures.push({ label: cleanup.label, error });
    }
  }
  if (failures.length > 0) throw new CleanupError(failures);
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** What cleanup needs from an OwnedTestSchema (structural, for testability). */
export interface OwnedSchemaHandle {
  readonly name: string;
  readonly ownership: SchemaOwnership;
  drop(): unknown;
}

/** A connection whose initialization state decides whether it can be used. */
export interface ManagedConnection {
  readonly isInitialized: boolean;
  destroy(): unknown;
}

/**
 * The drop step for an owned schema. It exists whenever an owner exists, so an
 * owned schema is never silently skipped. If the owner may hold a schema but
 * its administration connection is unusable, the step fails explicitly
 * (reported through CleanupError) instead of being skipped. The drop itself is
 * always OwnedTestSchema.drop(), so the ownership marker is never bypassed.
 */
export function ownedSchemaDropStep(
  label: string,
  owned: OwnedSchemaHandle | undefined,
  connection: Pick<ManagedConnection, 'isInitialized'> | undefined,
): CleanupStep | undefined {
  return step(
    label,
    () => {
      if (!owned) return undefined;
      if (owned.ownership !== 'absent' && !connection?.isInitialized) {
        throw new Error(
          `Cannot drop owned schema ${owned.name}: its administration connection is not initialized; the schema may remain and must be removed with its ownership marker.`,
        );
      }
      return owned.drop();
    },
    Boolean(owned),
  );
}

export interface VillageHttpCleanupResources {
  readonly app?: { close(): unknown };
  readonly source?: ManagedConnection;
  readonly owned?: OwnedSchemaHandle;
  readonly bootstrap?: ManagedConnection;
}

/**
 * The village HTTP suite's teardown, in order: application, pool, the
 * marker-verified schema drop, then the administration connection.
 */
export function villageHttpCleanupSteps(
  resources: VillageHttpCleanupResources,
): (CleanupStep | undefined)[] {
  const { app, source, owned, bootstrap } = resources;
  return [
    step('app.close', () => app?.close(), Boolean(app)),
    step(
      'source.destroy',
      () => source?.destroy(),
      Boolean(source?.isInitialized),
    ),
    ownedSchemaDropStep('owned.drop', owned, bootstrap),
    step(
      'bootstrap.destroy',
      () => bootstrap?.destroy(),
      Boolean(bootstrap?.isInitialized),
    ),
  ];
}
