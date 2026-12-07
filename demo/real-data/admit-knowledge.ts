import { randomUUID } from 'node:crypto';
import type {
  TransactionContext,
  TrustedExecutionContext,
} from '../../src/common/application/security-context';
import { PostgresKnowledgeD11Audit } from '../../src/modules/audit/infrastructure/postgres-knowledge-d11-audit';
import {
  createKnowledgeCreationIntegration,
  type KnowledgeCreationIntegrationOptions,
} from '../../src/modules/knowledge/infrastructure/knowledge-creation-integration';
import type { KnowledgeActor } from '../../src/modules/knowledge/application/knowledge-admission.ports';
import {
  KnowledgeClaimId,
  KnowledgeStatement,
} from '../../src/modules/knowledge/domain';
import type {
  CitationSourceUseBinding,
  CitationSourceUseDecisionProvider,
} from '../../src/modules/sources/application/citation-source-use.ports';
import { TransactionalCitationSourceUse } from '../../src/modules/sources/infrastructure/citation-source-use';
import { SourceId } from '../../src/modules/sources/domain';
import { VillageId } from '../../src/modules/village/domain';
import { loaderId, type RealIdentity } from './identity';
import {
  amendment,
  type ApprovedClaim,
  type ApprovedVillage,
} from './inventory';
import { permittedSources, claimStatement, villageState } from './records';

export async function admitKnowledge(
  iam: RealIdentity,
  context: TrustedExecutionContext,
  village: ApprovedVillage,
  claim: ApprovedClaim,
) {
  const { authentication, policy, work, store } = iam;
  const manager = work.manager.bind(work);
  const id = KnowledgeClaimId.from(claim.id);
  const audit = new PostgresKnowledgeD11Audit(authentication, work, loaderId);
  const actors = new WeakMap<TransactionContext, KnowledgeActor>();
  const rights = new WeakMap<
    object,
    { binding: CitationSourceUseBinding; tx: TransactionContext }
  >();
  const reviews = new WeakMap<object, TransactionContext>();

  async function permits(
    binding: CitationSourceUseBinding,
    tx: TransactionContext,
  ) {
    const target = binding.target;
    const source = claim.sources.find(
      ({ id }) => id === binding.sourceId.value,
    );
    return (
      binding.purpose === 'citation-attachment' &&
      iam.isClient(binding.principal, loaderId) &&
      binding.actorId === loaderId &&
      target.kind === 'knowledge-claim' &&
      target.villageId.value === village.id &&
      target.claimId.value === claim.id &&
      !!source &&
      (await permittedSources(manager(tx), [source], loaderId))
    );
  }

  const sourceUse: CitationSourceUseDecisionProvider & {
    manager: typeof manager;
  } = {
    manager,
    async evaluate(binding, tx) {
      if (!(await permits(binding, tx))) return { status: 'denied' };
      const decision = Object.freeze({});
      rights.set(decision, { binding, tx });
      return {
        status: 'allowed',
        decision,
        binding,
        expiresAt: (await store.now(tx)) + 60_000,
      };
    },
    async recheck(decision, binding, tx) {
      const original = rights.get(decision);
      return (
        original?.binding === binding &&
        original.tx === tx &&
        (await permits(binding, tx))
      );
    },
  };
  const verified = new TransactionalCitationSourceUse(
    authentication,
    policy,
    work,
    sourceUse,
  );
  const options: KnowledgeCreationIntegrationOptions = {
    work,
    authentication,
    policy,
    claimIds: { next: () => id },
    eventIds: { next: randomUUID },
    sourceUse,
    knowledgeAudit: { manager, append: audit.append.bind(audit) },
    citationAudit: {
      manager,
      appendKnowledge: audit.appendKnowledge.bind(audit),
      appendPopulation: audit.appendPopulation.bind(audit),
    },
    villageEligibility: {
      manager,
      async permits(target, actor, tx) {
        if (
          target.action !== 'create' ||
          target.claimId.value !== claim.id ||
          target.villageId.value !== village.id ||
          !iam.isClient(actor.principal, loaderId) ||
          !(await villageState(manager(tx), village, loaderId))?.eligible
        )
          return false;
        if (!actors.has(tx)) {
          actors.set(tx, actor);
          audit.bindCitationActor(tx, actor.principal);
        }
        return true;
      },
    },
    admission: {
      manager,
      async evaluate(target, revision, previous, citations, tx) {
        const actor = actors.get(tx);
        if (
          previous ||
          !actor ||
          target.action !== 'create' ||
          target.villageId.value !== village.id ||
          target.claimId.value !== claim.id ||
          revision.claimId.value !== claim.id ||
          revision.meaningRevision !== 1 ||
          revision.statement.text !== claimStatement(claim) ||
          citations.length !== claim.sources.length
        )
          return { status: 'inadequate' };
        for (const source of claim.sources) {
          const matches = citations.filter(
            ({ sourceId, target, locator }) =>
              sourceId.value === source.id &&
              locator === source.citation.locator &&
              target.kind === 'knowledge-claim' &&
              target.subjectId === claim.id &&
              target.meaningRevision === 1,
          );
          if (
            matches.length !== 1 ||
            !(await verified.permits(
              matches[0].sourceId,
              {
                kind: 'knowledge-claim',
                villageId: target.villageId,
                claimId: id,
              },
              actor.principal,
              tx,
            ))
          )
            return { status: 'denied' };
        }
        const review = Object.freeze({});
        reviews.set(review, tx);
        return { status: 'sufficient', review };
      },
      async recheck(review, tx) {
        return (
          reviews.get(review) === tx &&
          (await permittedSources(manager(tx), claim.sources, loaderId))
        );
      },
    },
  };
  const result = await createKnowledgeCreationIntegration(options).create(
    {
      villageId: VillageId.from(village.id),
      statement: KnowledgeStatement.from(claimStatement(claim)),
      origins: claim.sources.map(({ id, citation }) => ({
        sourceId: SourceId.from(id),
        locator: citation.locator,
      })),
      reason: amendment,
    },
    context,
  );
  if (
    result.status !== 'admitted' ||
    result.claimId.value !== claim.id ||
    result.meaningRevision !== 1
  ) {
    throw new Error('Knowledge admission failed: ' + result.status);
  }
}
