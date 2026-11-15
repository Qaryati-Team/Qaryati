import {
  AdministrativeAffiliation,
  CreatePlaceReference,
  GeographicKnowledgeState,
  GeographicProximity,
  PlaceReference,
  requireNonBlank,
  Village,
  VillageDomainError,
  VillageGeography,
  VillageId,
  VillageIdentityContext,
  VillageName,
} from '../domain';
import {
  CreateAdministrativeAffiliation,
  CreateGeographicProximity,
  CreateVillageApplicationError,
  CreateVillageCommand,
  CreateVillageIdentityContext,
  CreateVillageResult,
} from './create-village.contracts';
import {
  CREATE_VILLAGE_AUTHORIZATION_REQUEST,
  CreateVillageAuthorization,
  TransactionContext,
  TrustedExecutionContext,
  TrustedPrincipal,
  TrustedPrincipalResolver,
  UnitOfWork,
  VillageAudit,
  VillageIdConflictError,
  VillageIdSupplier,
  VillageRepository,
} from './create-village.ports';

export interface CreateVillageDependencies {
  readonly principalResolver: TrustedPrincipalResolver;
  readonly authorization: CreateVillageAuthorization;
  readonly unitOfWork: UnitOfWork;
  readonly idSupplier: VillageIdSupplier;
  readonly repository: VillageRepository;
  readonly audit: VillageAudit;
}

export class CreateVillageHandler {
  constructor(private readonly dependencies: CreateVillageDependencies) {}

  async execute(
    command: CreateVillageCommand,
    trustedContext: TrustedExecutionContext,
  ): Promise<CreateVillageResult> {
    const principal = await this.resolvePrincipal(trustedContext);

    try {
      return await this.dependencies.unitOfWork.run(async (transaction) => {
        const result = await this.createInsideTransaction(
          command,
          principal,
          transaction,
        );

        if (!result || !VillageId.isFactoryCreated(result.villageId)) {
          throw new CreateVillageApplicationError('unavailable');
        }

        return result;
      });
    } catch (error) {
      throw mapApplicationError(error);
    }
  }

  private async resolvePrincipal(
    trustedContext: TrustedExecutionContext,
  ): Promise<TrustedPrincipal> {
    let resolution: Awaited<ReturnType<TrustedPrincipalResolver['resolve']>>;

    try {
      resolution =
        await this.dependencies.principalResolver.resolve(trustedContext);
    } catch {
      throw new CreateVillageApplicationError('unavailable');
    }

    if (resolution?.status === 'unavailable') {
      throw new CreateVillageApplicationError('unavailable');
    }

    if (
      resolution?.status !== 'resolved' ||
      !resolution.principal ||
      typeof resolution.principal !== 'object'
    ) {
      throw new CreateVillageApplicationError('not-authorized');
    }

    return resolution.principal;
  }

  private async createInsideTransaction(
    command: CreateVillageCommand,
    principal: TrustedPrincipal,
    transaction: TransactionContext,
  ): Promise<CreateVillageResult> {
    const authorization =
      await this.dependencies.authorization.authorizeForCommit(
        CREATE_VILLAGE_AUTHORIZATION_REQUEST,
        principal,
        transaction,
      );

    if (authorization?.effect !== 'allow') {
      throw new CreateVillageApplicationError('not-authorized');
    }

    const { village, changeReason } = this.admitVillage(command);

    try {
      await this.dependencies.repository.insert(village, transaction);
    } catch (error) {
      if (error instanceof VillageIdConflictError) {
        throw new CreateVillageApplicationError('village-id-conflict');
      }

      throw new CreateVillageApplicationError('unavailable');
    }

    try {
      await this.dependencies.audit.appendVillageCreated({
        target: village,
        actor: principal,
        reason: changeReason,
        transaction,
      });
    } catch {
      throw new CreateVillageApplicationError('unavailable');
    }

    return Object.freeze({ villageId: village.id });
  }

  private admitVillage(command: CreateVillageCommand): {
    readonly village: Village;
    readonly changeReason: string;
  } {
    try {
      if (!command || typeof command !== 'object') {
        throw new VillageDomainError('Create Village command must be valid.');
      }

      if (!Array.isArray(command.names)) {
        throw new VillageDomainError('Village names must be an array.');
      }

      const id = this.supplyVillageId();
      if (!VillageId.isFactoryCreated(id)) {
        throw new CreateVillageApplicationError('unavailable');
      }

      const names = Array.from(command.names, (name) =>
        VillageName.create(name),
      );
      const identityContext = createIdentityContext(command.identityContext);
      const geography = createGeography(command.geography);
      const changeReason = requireNonBlank(
        command.changeReason,
        'Change reason',
      );

      return {
        village: Village.admit({ id, names, identityContext, geography }),
        changeReason,
      };
    } catch (error) {
      if (error instanceof CreateVillageApplicationError) {
        throw error;
      }

      if (error instanceof VillageDomainError) {
        throw new CreateVillageApplicationError('invalid-village');
      }

      throw new CreateVillageApplicationError('unavailable');
    }
  }

  private supplyVillageId(): VillageId {
    try {
      return this.dependencies.idSupplier.next();
    } catch {
      throw new CreateVillageApplicationError('unavailable');
    }
  }
}

function createIdentityContext(
  input: CreateVillageIdentityContext,
): VillageIdentityContext {
  if (input?.status === 'resolved') {
    return VillageIdentityContext.resolved(input.facts);
  }

  if (input?.status === 'unresolved') {
    return VillageIdentityContext.unresolved(input.reason, input.facts);
  }

  throw new VillageDomainError('Village identity status must be supported.');
}

function createGeography(
  input: CreateVillageCommand['geography'],
): VillageGeography {
  if (!input || typeof input !== 'object') {
    throw new VillageDomainError('Village geography input must be valid.');
  }

  return VillageGeography.create({
    administrativeAffiliation: createAdministrativeAffiliation(
      input.administrativeAffiliation,
    ),
    proximity: createProximity(input.proximity),
  });
}

function createAdministrativeAffiliation(
  input: CreateAdministrativeAffiliation,
): AdministrativeAffiliation {
  switch (input?.state) {
    case GeographicKnowledgeState.Known:
      return AdministrativeAffiliation.known(
        PlaceReference.create(input.place),
      );
    case GeographicKnowledgeState.Unknown:
      return AdministrativeAffiliation.unknown();
    case GeographicKnowledgeState.NotApplicable:
      return AdministrativeAffiliation.notApplicable();
    case GeographicKnowledgeState.NotVerified:
      return AdministrativeAffiliation.notVerified(
        PlaceReference.create(input.place),
      );
    default:
      throw new VillageDomainError(
        'Administrative affiliation state must be supported.',
      );
  }
}

function createProximity(
  input: CreateGeographicProximity,
): GeographicProximity {
  switch (input?.state) {
    case GeographicKnowledgeState.Known:
      return GeographicProximity.known(createPlaces(input.places));
    case GeographicKnowledgeState.Unknown:
      return GeographicProximity.unknown();
    case GeographicKnowledgeState.NotApplicable:
      return GeographicProximity.notApplicable();
    case GeographicKnowledgeState.NotVerified:
      return GeographicProximity.notVerified(createPlaces(input.places));
    default:
      throw new VillageDomainError(
        'Geographic proximity state must be supported.',
      );
  }
}

function createPlaces(
  places: readonly CreatePlaceReference[],
): readonly PlaceReference[] {
  if (!Array.isArray(places)) {
    throw new VillageDomainError(
      'Geographic proximity places must be an array.',
    );
  }

  return Array.from(places, (place) => PlaceReference.create(place));
}

function mapApplicationError(error: unknown): CreateVillageApplicationError {
  return error instanceof CreateVillageApplicationError
    ? error
    : new CreateVillageApplicationError('unavailable');
}
