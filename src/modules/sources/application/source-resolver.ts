import type { TrustedExecutionContext } from '../../../common/application/security-context';
import { SourceDescriptor, SourceId } from '../domain';
import type { CreateSourceDescriptor } from '../domain';
import type {
  SourceDescriptorReader,
  SourceReadResult,
  SourceReadScope,
  SourceReferenceReader,
  SourceResolutionBoundary,
  SourceResolutionIntent,
  SourceResolutionResult,
} from './source-resolution.ports';

/** Snapshot data descriptors, never input getters or repeated Proxy get reads.
 * All retained values are validated after capture; traps may throw, caught by
 * the caller. No coercion, JSON serialization or spreading untrusted objects.
 */
function data(
  value: unknown,
  allowed: readonly string[],
  extraPrototype?: object,
): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid data.');
  }
  const prototype = Object.getPrototypeOf(value);
  if (
    prototype !== null &&
    prototype !== Object.prototype &&
    prototype !== extraPrototype
  ) {
    throw new Error('Invalid prototype.');
  }
  const snapshot: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string' || !allowed.includes(key)) {
      throw new Error('Unsupported field.');
    }
    const property = Object.getOwnPropertyDescriptor(value, key);
    if (!property || !('value' in property))
      throw new Error('Invalid property.');
    snapshot[key] = property.value;
  }
  return snapshot;
}

function descriptor(value: unknown): SourceDescriptor {
  const fields = data(
    value,
    ['originType', 'originContext', 'title'],
    SourceDescriptor.prototype,
  );
  // Factory validates the exact captured primitive values, not the original.
  return SourceDescriptor.create(fields as unknown as CreateSourceDescriptor);
}

function intentSnapshot(value: unknown): SourceResolutionIntent {
  const fields = data(value, ['kind', 'sourceId', 'descriptor']);
  if (fields.kind === 'reference' && !('descriptor' in fields)) {
    if (!SourceId.isFactoryCreated(fields.sourceId))
      throw new Error('Invalid ID.');
    return Object.freeze({ kind: 'reference', sourceId: fields.sourceId });
  }
  if (fields.kind === 'descriptor' && !('sourceId' in fields)) {
    return Object.freeze({
      kind: 'descriptor',
      descriptor: descriptor(fields.descriptor),
    });
  }
  throw new Error('Invalid intent.');
}

function readSnapshot(value: unknown): SourceReadResult {
  const result = data(value, ['status', 'source']);
  if (result.status === 'found') {
    const source = data(result.source, ['sourceId', 'descriptor']);
    if (!SourceId.isFactoryCreated(source.sourceId))
      throw new Error('Invalid ID.');
    return Object.freeze({
      status: 'found',
      source: Object.freeze({
        sourceId: source.sourceId,
        descriptor: descriptor(source.descriptor),
      }),
    });
  }
  if (
    !('source' in result) &&
    (result.status === 'missing' ||
      result.status === 'ambiguous' ||
      result.status === 'denied' ||
      result.status === 'unavailable')
  ) {
    return Object.freeze({ status: result.status });
  }
  throw new Error('Invalid read result.');
}

function disclosedSnapshot(
  value: unknown,
  original: SourceReadResult,
): SourceResolutionResult {
  const result = data(value, ['status', 'source']);
  if (result.status === 'denied' && !('source' in result)) {
    return Object.freeze({ status: 'denied' });
  }
  if (result.status !== original.status)
    throw new Error('Outcome substitution.');
  if (original.status !== 'found') {
    if ('source' in result) throw new Error('Unexpected source.');
    return Object.freeze({ status: original.status });
  }
  const source = data(result.source, ['sourceId', 'title']);
  if (
    !SourceId.isFactoryCreated(source.sourceId) ||
    !source.sourceId.equals(original.source.sourceId) ||
    (source.title !== undefined &&
      source.title !== original.source.descriptor.title)
  ) {
    throw new Error('Source substitution.');
  }
  return Object.freeze({
    status: 'found',
    source: Object.freeze({
      sourceId: source.sourceId,
      ...(source.title === undefined ? {} : { title: source.title as string }),
    }),
  });
}

/** PROPOSED bounded read-only application core, NOT an accepted H04/H05
 * production integration. No writes, evidence adequacy, audit, head, network,
 * transaction or HIS-01 admission responsibility. All dependencies are injected.
 */
export class SourceResolver {
  constructor(
    private readonly boundary: SourceResolutionBoundary,
    private readonly references: SourceReferenceReader,
    private readonly descriptors?: SourceDescriptorReader,
  ) {}

  async resolve(
    input: SourceResolutionIntent,
    context: TrustedExecutionContext,
  ): Promise<SourceResolutionResult> {
    let intent: SourceResolutionIntent;
    try {
      intent = intentSnapshot(input);
    } catch {
      return Object.freeze({ status: 'invalid-intent' });
    }
    try {
      const access = data(await this.boundary.authorize(intent, context), [
        'status',
        'scope',
      ]);
      if (access.status === 'denied' && !('scope' in access)) {
        return Object.freeze({ status: 'denied' });
      }
      if (access.status === 'unavailable' && !('scope' in access)) {
        return Object.freeze({ status: 'unavailable' });
      }
      if (
        access.status !== 'allowed' ||
        access.scope === null ||
        typeof access.scope !== 'object'
      ) {
        throw new Error('Invalid boundary decision.');
      }
      // Opaque scope provenance is the trusted injected boundary's obligation.
      const scope = access.scope as SourceReadScope;
      if (intent.kind === 'descriptor' && !this.descriptors) {
        return Object.freeze({ status: 'unsupported' });
      }
      const result = readSnapshot(
        intent.kind === 'reference'
          ? await this.references.findById(intent.sourceId, scope)
          : await this.descriptors!.resolve(intent.descriptor, scope),
      );
      if (
        result.status === 'found' &&
        intent.kind === 'reference' &&
        !result.source.sourceId.equals(intent.sourceId)
      ) {
        throw new Error('Wrong source identity.');
      }
      if (result.status === 'denied' || result.status === 'unavailable') {
        return Object.freeze({ status: result.status });
      }
      return disclosedSnapshot(
        await this.boundary.disclose(result, scope),
        result,
      );
    } catch {
      // No raw dependency errors, descriptors, private identity or counts escape.
      return Object.freeze({ status: 'unavailable' });
    }
  }
}
