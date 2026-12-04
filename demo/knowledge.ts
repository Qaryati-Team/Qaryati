import { Module } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Member3KnowledgeDemoModule } from '../src/demo/member3-knowledge-demo.module';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import { PolicyDecision } from '../src/modules/identity/application/policy';
import {
  AuthorizationDeniedError,
  type PolicyRequest,
} from '../src/modules/identity/domain/authorization';
import { IdentityModule } from '../src/modules/identity/identity.module';
import { AuthorityEntity } from '../src/modules/identity/infrastructure/entities';
import { IdentityStore } from '../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { createKnowledgeCreationIntegration } from '../src/modules/knowledge/infrastructure/knowledge-creation-integration';
import { createKnowledgeMaterialRevisionIntegration } from '../src/modules/knowledge/infrastructure/knowledge-material-revision-integration';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { ProtectedSourceEntity } from '../src/modules/sources/infrastructure/persistence/source.entity';
import { VillageId } from '../src/modules/village/domain';
import { COURSEWORK_ACTORS } from './actors';
import {
  courseworkKnowledgeAttribution,
  courseworkKnowledgeReadAuthority,
  courseworkKnowledgeWriteAuthorities,
} from './knowledge-authority';
import {
  COURSEWORK_KNOWLEDGE_FIXTURES,
  COURSEWORK_KNOWLEDGE_SOURCES,
  COURSEWORK_KNOWLEDGE_VILLAGES,
  courseworkClaimIds,
  fixtureClaimId,
  newClaimSlots,
} from './knowledge-fixtures';

function courseworkKnowledgeOptions(
  source: DataSource,
  work: IdentityUnitOfWork,
  authentication: AuthenticationService,
  policy: PolicyDecision,
) {
  const decisions = courseworkKnowledgeWriteAuthorities(
    work,
    authentication,
    policy,
  );
  const common = {
    work,
    authentication,
    policy,
    eventIds: { next: randomUUID },
  };
  function creationForClaim(claimId?: KnowledgeClaimId) {
    return {
      ...common,
      ...decisions.creation,
      claimIds: {
        next: () => {
          if (!claimId)
            throw new Error('No scoped Knowledge identity was allocated.');
          return claimId;
        },
      },
    };
  }
  const revision = { ...common, ...decisions.revision };

  const createApplication: ReturnType<
    typeof createKnowledgeCreationIntegration
  > = {
    async create(command, context) {
      const actor = await authentication.resolve(context);
      if (actor.status === 'unavailable') return { status: 'unavailable' };
      if (
        actor.status !== 'resolved' ||
        authentication.actor(actor.principal)?.id !==
          COURSEWORK_ACTORS.contributor
      )
        return { status: 'denied' };
      const slots = newClaimSlots(command.villageId);
      if (!slots.length) return { status: 'denied' };
      const findOccupied = (ids: readonly KnowledgeClaimId[]) =>
        work.run(async (transaction) => {
          const decision = await policy.evaluate(
            {
              operation: 'Maintain Historical Knowledge',
              permission: 'W',
              informationType: 'Historical Knowledge',
              scope: { kind: 'village', villageId: command.villageId.value },
            },
            { principal: actor.principal, transaction },
          );
          if (decision.effect !== 'allow') throw new AuthorizationDeniedError();
          return work
            .manager(transaction)
            .query<{ id: string }[]>(
              'SELECT id FROM knowledge_claim WHERE id = ANY($1::text[])',
              [ids.map((id) => id.value)],
            );
        });
      try {
        const occupied = await findOccupied(slots);
        const claimId = slots.find(
          (slot) => !occupied.some(({ id }) => id === slot.value),
        );
        if (!claimId) return { status: 'conflict' };
        const result = await createKnowledgeCreationIntegration(
          creationForClaim(claimId),
        ).create(command, context);
        // Concurrent requests can select one empty slot. A retry can choose
        // another slot after a fresh decision for the same Village.
        if (
          result.status === 'unavailable' &&
          (await findOccupied([claimId])).length
        ) {
          return { status: 'conflict' };
        }
        return result;
      } catch (error) {
        if (error instanceof AuthorizationDeniedError)
          return { status: 'denied' };
        throw error;
      }
    },
  };

  return {
    source,
    readAuthority: courseworkKnowledgeReadAuthority(authentication),
    readAttribution: courseworkKnowledgeAttribution,
    creation: creationForClaim(),
    revision,
    createApplication,
    creationForClaim,
  };
}

@Module({
  imports: [
    Member3KnowledgeDemoModule.registerAsync({
      imports: [IdentityModule],
      inject: [
        DataSource,
        IdentityUnitOfWork,
        AuthenticationService,
        PolicyDecision,
      ],
      useFactory: courseworkKnowledgeOptions,
    }),
  ],
})
export class CourseworkKnowledgeModule {}

function courseworkKnowledgeGrants() {
  const grants: PolicyRequest[] = [];
  for (const villageId of COURSEWORK_KNOWLEDGE_VILLAGES) {
    grants.push({
      operation: 'Maintain Historical Knowledge',
      permission: 'W',
      informationType: 'Historical Knowledge',
      scope: { kind: 'village', villageId },
    });
    for (const objectId of courseworkClaimIds(VillageId.from(villageId))) {
      const scope = {
        kind: 'object',
        villageId,
        objectType: 'knowledge-claim',
        objectId,
      } as const;
      grants.push(
        {
          operation: 'Maintain Historical Knowledge',
          permission: 'W',
          informationType: 'Historical Knowledge',
          scope,
        },
        {
          operation: 'Maintain Source Attribution',
          permission: 'W',
          informationType: 'Source Attribution',
          scope,
        },
      );
    }
  }
  return grants;
}

async function seedSourcesAndGrants(
  source: DataSource,
  work: IdentityUnitOfWork,
  contributorId: string,
) {
  const store = new IdentityStore(source, work);
  await work.run(async (tx) => {
    await store.lockExclusive(tx);
    const manager = work.manager(tx);
    for (const { id, descriptor } of COURSEWORK_KNOWLEDGE_SOURCES) {
      const rows = await manager.query<
        { origin_type: string; origin_context: string; title: string }[]
      >(
        'SELECT origin_type, origin_context, title FROM information_source WHERE id=$1',
        [id.value],
      );
      if (!rows.length) {
        await manager.insert(ProtectedSourceEntity, {
          id: id.value,
          originType: descriptor.originType,
          originContext: descriptor.originContext,
          title: descriptor.title,
        });
      } else if (
        rows[0].origin_type !== descriptor.originType ||
        rows[0].origin_context !== descriptor.originContext ||
        rows[0].title !== descriptor.title
      ) {
        throw new Error(
          'Existing coursework Source differs from its approved fictional descriptor.',
        );
      }
    }
    const now = await store.now(tx);
    const requests = courseworkKnowledgeGrants();
    await manager.upsert(
      AuthorityEntity,
      requests.map((request, index) => ({
        ...request,
        id:
          'f2000000-0000-4000-8000-' +
          (index + 1).toString(16).padStart(12, '0'),
        principalId: contributorId,
        responsibility: 'Contributor' as const,
        validFrom: new Date(now),
        expiresAt: new Date(now + 2 * 60 * 60_000),
        revoked: false,
      })),
      ['id'],
    );
  });
}

export interface CourseworkKnowledgeTarget {
  readonly villageId: string;
  readonly claimId: string;
  readonly meaningRevision: number;
  readonly evidenceVersion: number;
}

export async function seedCourseworkKnowledge(
  source: DataSource,
  work: IdentityUnitOfWork,
  authentication: AuthenticationService,
  policy: PolicyDecision,
  contributorId: string,
  contributorToken: string,
): Promise<{
  overview: CourseworkKnowledgeTarget;
  retirement: CourseworkKnowledgeTarget;
}> {
  const authenticated = await authentication.authenticate(
    'Bearer ' + contributorToken,
  );
  if (
    contributorId !== COURSEWORK_ACTORS.contributor ||
    authenticated.status !== 'authenticated' ||
    authentication.actor(authenticated.principal)?.id !== contributorId
  ) {
    throw new Error(
      'Coursework Knowledge requires the synthetic contributor session.',
    );
  }
  const seedLock = source.createQueryRunner();
  await seedLock.connect();
  try {
    // Serialize independent seed commands across their existing application
    // transactions. The disposable database connection holds this lock.
    await seedLock.query('SELECT pg_advisory_lock(72619, 178)');
    await seedSourcesAndGrants(source, work, contributorId);
    const options = courseworkKnowledgeOptions(
      source,
      work,
      authentication,
      policy,
    );
    const revisions = createKnowledgeMaterialRevisionIntegration(
      options.revision,
    );
    const committed = new Map<string, KnowledgeClaimId>();
    for (const fixture of COURSEWORK_KNOWLEDGE_FIXTURES) {
      const planned = fixtureClaimId(fixture.key);
      const [stored] = await source.query<
        { claim_id: string; statement: string; author_principal_id: string }[]
      >(
        `SELECT r.claim_id, r.statement, c.author_principal_id
         FROM knowledge_revision r
         JOIN knowledge_claim c ON c.id=r.claim_id
         JOIN knowledge_claim_village v ON v.claim_id=r.claim_id
         WHERE r.claim_id=$1 AND r.meaning_revision=$2 AND v.village_id=$3`,
        [planned.value, fixture.revision, fixture.intent.villageId.value],
      );
      if (stored) {
        if (
          stored.statement !== fixture.intent.statement.text ||
          stored.author_principal_id !== contributorId
        ) {
          throw new Error(
            'Existing coursework Knowledge differs from its retained fixture.',
          );
        }
        committed.set(fixture.key, KnowledgeClaimId.from(stored.claim_id));
        continue;
      }

      let result;
      if (fixture.revision === 1) {
        result = await createKnowledgeCreationIntegration(
          options.creationForClaim(planned),
        ).create(fixture.intent, authenticated.context);
      } else {
        const claimId = committed.get(fixture.key);
        if (!claimId) throw new Error('No committed initial coursework claim.');
        result = await revisions.reviseMaterialMeaning(
          {
            ...fixture.intent,
            claimId,
            expectedRevision: fixture.revision - 1,
          },
          authenticated.context,
        );
      }
      if (
        result.status !== 'admitted' ||
        result.meaningRevision !== fixture.revision
      ) {
        throw new Error(
          `Coursework Knowledge admission failed for ${fixture.key}: ${result.status}.`,
        );
      }
      committed.set(fixture.key, result.claimId);
    }

    async function target(key: string): Promise<CourseworkKnowledgeTarget> {
      const claimId = committed.get(key);
      if (!claimId)
        throw new Error('Coursework Knowledge target identity unavailable.');
      const rows = await source.query<
        {
          village_id: string;
          meaning_revision: string;
          evidence_version: string;
        }[]
      >(
        `SELECT v.village_id, p.meaning_revision, h.evidence_version
         FROM knowledge_current_meaning p
         JOIN knowledge_claim_village v USING (claim_id)
         JOIN knowledge_citation_head h USING (claim_id)
         WHERE p.claim_id=$1`,
        [claimId.value],
      );
      const meaningRevision = Number(rows[0]?.meaning_revision);
      const evidenceVersion = Number(rows[0]?.evidence_version);
      if (
        rows.length !== 1 ||
        !Number.isSafeInteger(meaningRevision) ||
        meaningRevision < 1 ||
        !Number.isSafeInteger(evidenceVersion) ||
        evidenceVersion < 1
      )
        throw new Error('Coursework Knowledge target unavailable.');
      return {
        claimId: claimId.value,
        villageId: rows[0].village_id,
        meaningRevision,
        evidenceVersion,
      };
    }
    return {
      overview: await target('overview'),
      retirement: await target('event-alternative'),
    };
  } finally {
    try {
      await seedLock.query('SELECT pg_advisory_unlock(72619, 178)');
    } finally {
      await seedLock.release();
    }
  }
}
