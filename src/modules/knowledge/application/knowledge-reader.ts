import type { TrustedExecutionContext } from '../../../common/application/security-context';
import { VillageId } from '../../village/domain';
import {
  KnowledgeClaimId,
  KnowledgeRevision,
  KnowledgeStatement,
} from '../domain';
import { captureData } from '../domain/domain-validation';
import type { CreateKnowledgeRevision } from '../domain';
import type {
  KnowledgeReadBoundary,
  KnowledgeReadIntent,
  KnowledgeReadResult,
  KnowledgeReadScope,
  KnowledgeRecordReader,
  KnowledgeRecordResult,
} from './knowledge-read.ports';

function intentSnapshot(input: unknown): KnowledgeReadIntent {
  const { villageId, claimId } = captureData(input, ['villageId', 'claimId']);
  if (
    !VillageId.isFactoryCreated(villageId) ||
    !KnowledgeClaimId.isFactoryCreated(claimId)
  ) {
    throw new Error('Invalid identities.');
  }
  return Object.freeze({ villageId, claimId });
}

/** Reconstruct structural meaning using the existing factory. Revision has no
 * authenticity registry; shape/prototype alone never proves admission/truth.
 * Capture data descriptors once even for a revision instance, then validate the
 * exact retained values. No input getter or Proxy get property is invoked.
 */
function revisionSnapshot(input: unknown): KnowledgeRevision {
  if (
    input !== null &&
    typeof input === 'object' &&
    Object.getPrototypeOf(input) === KnowledgeRevision.prototype
  ) {
    const fields: Record<string, unknown> = Object.create(null);
    for (const key of Reflect.ownKeys(input)) {
      const property = Object.getOwnPropertyDescriptor(input, key);
      if (
        typeof key !== 'string' ||
        !['claimId', 'meaningRevision', 'statement'].includes(key) ||
        !property ||
        !('value' in property)
      ) {
        throw new Error('Invalid revision data.');
      }
      fields[key] = property.value;
    }
    return KnowledgeRevision.create(
      fields as unknown as CreateKnowledgeRevision,
    );
  }
  return KnowledgeRevision.create(input as CreateKnowledgeRevision);
}

function recordSnapshot(
  input: unknown,
  intent: KnowledgeReadIntent,
): KnowledgeRecordResult {
  const fields = captureData(input, ['status', 'villageId', 'revision']);
  if (fields.status === 'found') {
    if (
      !VillageId.isFactoryCreated(fields.villageId) ||
      fields.villageId.value !== intent.villageId.value
    ) {
      throw new Error('Wrong Village context.');
    }
    const revision = revisionSnapshot(fields.revision);
    if (!revision.claimId.equals(intent.claimId)) {
      throw new Error('Wrong claim identity.');
    }
    return Object.freeze({
      status: 'found',
      villageId: fields.villageId,
      revision,
    });
  }
  if (
    !('villageId' in fields) &&
    !('revision' in fields) &&
    (fields.status === 'missing' ||
      fields.status === 'denied' ||
      fields.status === 'unavailable')
  ) {
    return Object.freeze({ status: fields.status });
  }
  throw new Error('Invalid record result.');
}

function disclosureSnapshot(
  input: unknown,
  record: KnowledgeRecordResult,
): KnowledgeReadResult {
  const fields = captureData(input, ['status', 'claim']);
  if (fields.status === 'denied' && !('claim' in fields)) {
    return Object.freeze({ status: 'denied' });
  }
  if (fields.status !== record.status) throw new Error('Outcome substitution.');
  if (record.status !== 'found') {
    if ('claim' in fields) throw new Error('Unexpected claim.');
    return Object.freeze({ status: record.status });
  }
  const { claimId, meaningRevision, statement } = captureData(fields.claim, [
    'claimId',
    'meaningRevision',
    'statement',
  ]);
  if (
    !KnowledgeClaimId.isFactoryCreated(claimId) ||
    !claimId.equals(record.revision.claimId) ||
    meaningRevision !== record.revision.meaningRevision ||
    (statement !== undefined &&
      (!KnowledgeStatement.isFactoryCreated(statement) ||
        statement.text !== record.revision.statement.text))
  ) {
    throw new Error('Meaning substitution.');
  }
  return Object.freeze({
    status: 'found',
    claim: Object.freeze({
      claimId,
      meaningRevision: record.revision.meaningRevision,
      ...(statement === undefined ? {} : { statement }),
    }),
  });
}

/** PROPOSED bounded read core using merged values/shared handles only.
 * Structural reconstruction is NOT historical admission, evidence adequacy,
 * verification, source rights or public classification. No write/audit/source
 * lookup or transaction participant is required by this service.
 */
export class KnowledgeReader {
  constructor(
    private readonly boundary: KnowledgeReadBoundary,
    private readonly records: KnowledgeRecordReader,
  ) {}

  async read(
    input: KnowledgeReadIntent,
    context: TrustedExecutionContext,
  ): Promise<KnowledgeReadResult> {
    let intent: KnowledgeReadIntent;
    try {
      intent = intentSnapshot(input);
    } catch {
      return Object.freeze({ status: 'invalid-intent' });
    }
    try {
      const access = captureData(
        await this.boundary.authorize(intent, context),
        ['status', 'scope'],
      );
      if (
        (access.status === 'denied' || access.status === 'unavailable') &&
        !('scope' in access)
      ) {
        return Object.freeze({ status: access.status });
      }
      if (
        access.status !== 'allowed' ||
        access.scope === null ||
        typeof access.scope !== 'object' ||
        Array.isArray(access.scope)
      ) {
        throw new Error('Invalid boundary decision.');
      }
      // Runtime provenance/purpose binding belongs to the injected boundary.
      const scope = access.scope as KnowledgeReadScope;
      const record = recordSnapshot(
        await this.records.findInVillage(intent, scope),
        intent,
      );
      if (record.status === 'denied' || record.status === 'unavailable') {
        return Object.freeze({ status: record.status });
      }
      return disclosureSnapshot(
        await this.boundary.disclose(record, scope),
        record,
      );
    } catch {
      // No protected text, association, source details or raw errors escape.
      return Object.freeze({ status: 'unavailable' });
    }
  }
}
