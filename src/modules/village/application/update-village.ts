import { isDeepStrictEqual } from 'node:util';
import type {
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
  TrustedPrincipalResolver,
  UnitOfWork,
} from '../../../common/application/security-context';
import {
  requireNonBlank,
  Village,
  VillageDomainError,
  VillageGeography,
  VillageId,
  VillageNameRole,
} from '../domain';
import type {
  CreateVillageCommand,
  CreateVillageGeography,
} from './create-village.contracts';
import type { VillageCreatedAuditInput } from './create-village.ports';
import {
  createAdministrativeAffiliation,
  createIdentityContext,
  createNames,
  createProximity,
} from './village-content';

export const MAX_VILLAGE_REVISION = 2_147_483_647;

export interface UpdateVillageCommand extends Partial<
  Pick<CreateVillageCommand, 'names' | 'identityContext'>
> {
  readonly villageId: string;
  readonly expectedRevision: number;
  readonly changeReason: string;
  readonly geography?: Partial<CreateVillageGeography>;
}

export type UpdateVillageFailure =
  | 'invalid-request'
  | 'invalid-village'
  | 'not-authorized'
  | 'not-found'
  | 'revision-conflict'
  | 'unavailable';

export class UpdateVillageError extends Error {
  constructor(readonly outcome: UpdateVillageFailure) {
    super(outcome);
    this.name = 'UpdateVillageError';
  }
}

export interface VillageUpdateAuthorization {
  /** Allow must install the required final authorization recheck. */
  authorizeForCommit(
    request: Readonly<{
      operation: 'Edit Village / Geography / Economy';
      permission: 'W';
      informationType: 'Village Information';
      scope: { readonly kind: 'village'; readonly villageId: string };
    }>,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<{ readonly effect: 'allow' | 'deny' }>;
}

export interface VillageUpdateAudit {
  appendVillageUpdated(input: VillageCreatedAuditInput): Promise<void>;
}

export interface VersionedVillage {
  readonly village: Village;
  readonly revision: number;
}

export interface VillageChangedSections {
  readonly names: boolean;
  readonly appendIdentityFactsFrom?: number;
  readonly affiliation: boolean;
  readonly proximity?: Readonly<{
    appendPlacesFrom: number;
    stateChanged: boolean;
  }>;
}

export interface VillageUpdateRepository {
  /** Lock the stable Village row before loading its immutable snapshot. */
  findForUpdate(
    id: VillageId,
    transaction: TransactionContext,
  ): Promise<VersionedVillage | undefined>;

  /** Compare and advance the revision before writing changed sections. */
  update(
    village: Village,
    expectedRevision: number,
    changed: VillageChangedSections,
    transaction: TransactionContext,
  ): Promise<boolean>;
}

export interface VillageUpdateReceipt {
  readonly villageId: VillageId;
  readonly revision: number;
}

export class UpdateVillageHandler {
  constructor(
    private readonly dependencies: {
      readonly principalResolver: TrustedPrincipalResolver;
      readonly authorization: VillageUpdateAuthorization;
      readonly unitOfWork: UnitOfWork;
      readonly repository: VillageUpdateRepository;
      readonly audit: VillageUpdateAudit;
    },
  ) {}

  async execute(
    command: UpdateVillageCommand,
    context: TrustedExecutionContext,
  ): Promise<VillageUpdateReceipt> {
    const input = capture(command);
    const id = VillageId.from(input.villageId);
    const { principalResolver, authorization, unitOfWork, repository, audit } =
      this.dependencies;

    try {
      if (!authorization) throw new UpdateVillageError('not-authorized');
      const resolved = await principalResolver.resolve(context);
      if (resolved.status === 'unavailable')
        throw new UpdateVillageError('unavailable');
      if (resolved.status !== 'resolved')
        throw new UpdateVillageError('not-authorized');
      const actor = resolved.principal;

      return await unitOfWork.run(async (transaction) => {
        const decision = await authorization.authorizeForCommit(
          {
            operation: 'Edit Village / Geography / Economy',
            permission: 'W',
            informationType: 'Village Information',
            scope: { kind: 'village', villageId: id.value },
          },
          actor,
          transaction,
        );
        if (decision?.effect !== 'allow')
          throw new UpdateVillageError('not-authorized');
        const current = await repository.findForUpdate(id, transaction);
        if (!current) throw new UpdateVillageError('not-found');
        if (!id.equals(current.village.id))
          throw new UpdateVillageError('unavailable');
        if (current.revision !== input.expectedRevision) {
          throw new UpdateVillageError('revision-conflict');
        }

        const { candidate, reason } = revise(current.village, input);
        const changed = planPreservingUpdate(current.village, candidate);
        if (
          !changed.names &&
          changed.appendIdentityFactsFrom === undefined &&
          !changed.affiliation &&
          !changed.proximity
        ) {
          return Object.freeze({ villageId: id, revision: current.revision });
        }
        if (current.revision === MAX_VILLAGE_REVISION) {
          throw new UpdateVillageError('unavailable');
        }
        if (
          !(await repository.update(
            candidate,
            current.revision,
            changed,
            transaction,
          ))
        ) {
          throw new UpdateVillageError('revision-conflict');
        }
        await audit.appendVillageUpdated({
          target: candidate,
          actor,
          reason,
          transaction,
        });
        return Object.freeze({ villageId: id, revision: current.revision + 1 });
      });
    } catch (error) {
      throw error instanceof UpdateVillageError
        ? error
        : new UpdateVillageError('unavailable');
    }
  }
}

function capture(command: UpdateVillageCommand): UpdateVillageCommand {
  try {
    const input = structuredClone(command);
    if (
      typeof input?.villageId === 'string' &&
      input.villageId.trim() &&
      !input.villageId.includes('\0') &&
      Number.isInteger(input.expectedRevision) &&
      input.expectedRevision >= 1 &&
      input.expectedRevision <= MAX_VILLAGE_REVISION
    ) {
      // The clone can come from another realm (for example in a test VM).
      // Rebuild plain name context locally before the Domain Core validates it.
      if (!Array.isArray(input.names)) return input;
      return {
        ...input,
        names: input.names.map((name) =>
          Object.prototype.toString.call(name?.context) === '[object Object]'
            ? { ...name, context: { ...name.context } }
            : name,
        ),
      };
    }
  } catch {
    // Malformed internal input uses the same safe response as HTTP validation.
  }
  throw new UpdateVillageError('invalid-request');
}

function revise(current: Village, input: UpdateVillageCommand) {
  try {
    const { names, identityContext, geography } = input;
    if (
      (names === undefined &&
        identityContext === undefined &&
        geography === undefined) ||
      (geography !== undefined &&
        (!geography ||
          (geography.administrativeAffiliation === undefined &&
            geography.proximity === undefined)))
    ) {
      throw new VillageDomainError('A Village change must be supplied.');
    }
    const candidate = Village.admit({
      id: current.id,
      names: names === undefined ? current.names : createNames(names),
      identityContext:
        identityContext === undefined
          ? current.identityContext
          : createIdentityContext(identityContext),
      geography: VillageGeography.create({
        administrativeAffiliation:
          geography?.administrativeAffiliation === undefined
            ? current.geography.administrativeAffiliation
            : createAdministrativeAffiliation(
                geography.administrativeAffiliation,
              ),
        proximity:
          geography?.proximity === undefined
            ? current.geography.proximity
            : createProximity(geography.proximity),
      }),
    });
    return {
      candidate,
      reason: requireNonBlank(input.changeReason, 'Change reason'),
    };
  } catch (error) {
    if (error instanceof VillageDomainError)
      throw new UpdateVillageError('invalid-village');
    throw error;
  }
}

function planPreservingUpdate(
  before: Village,
  after: Village,
): VillageChangedSections {
  // Roles are a set, but the name's position is its persisted ordinal.
  const names = (village: Village) =>
    village.names.map(({ text, context, roles }) => ({
      text,
      context,
      roles: [...roles].sort(),
    }));
  const previousNames = names(before);
  const nextNames = names(after);
  if (
    previousNames.some(
      (name, ordinal) =>
        (name.roles.includes(VillageNameRole.Historical) ||
          name.context.temporalContext !== undefined) &&
        !isDeepStrictEqual(name, nextNames[ordinal]),
    )
  ) {
    throw new UpdateVillageError('invalid-village');
  }

  const previousFacts = before.identityContext.facts;
  const nextFacts = after.identityContext.facts;
  const previousProximity = before.geography.proximity.knowledge;
  const nextProximity = after.geography.proximity.knowledge;
  const previousPlaces = previousProximity.value ?? [];
  const nextPlaces = nextProximity.value ?? [];
  const stateChanged = previousProximity.state !== nextProximity.state;
  if (
    !preservesPrefix(previousFacts, nextFacts) ||
    (previousProximity.hasSuppliedValue &&
      (stateChanged || !preservesPrefix(previousPlaces, nextPlaces)))
  ) {
    throw new UpdateVillageError('invalid-village');
  }

  return {
    names: !isDeepStrictEqual(previousNames, nextNames),
    appendIdentityFactsFrom:
      nextFacts.length > previousFacts.length
        ? previousFacts.length
        : undefined,
    affiliation: !isDeepStrictEqual(
      before.geography.administrativeAffiliation,
      after.geography.administrativeAffiliation,
    ),
    proximity:
      stateChanged || nextPlaces.length > previousPlaces.length
        ? { appendPlacesFrom: previousPlaces.length, stateChanged }
        : undefined,
  };
}

function preservesPrefix<T>(
  before: readonly T[],
  after: readonly T[],
): boolean {
  return before.every((value, ordinal) =>
    isDeepStrictEqual(value, after[ordinal]),
  );
}
