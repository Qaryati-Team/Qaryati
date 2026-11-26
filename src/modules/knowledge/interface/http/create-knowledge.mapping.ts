import type { CreateKnowledgeCommand } from '../../application/knowledge-admission.ports';
import { KnowledgeStatement } from '../../domain';
import {
  KnowledgeDomainError,
  requireNonBlank,
} from '../../domain/domain-validation';
import { VillageId } from '../../../village/domain';
import { SourceId } from '../../../sources/domain';
import type { CreateKnowledgeRequest } from './create-knowledge.request';

/** Defensive data-only capture also accepts the validated DTO class instances.
 * Unknown/accessor fields fail rather than becoming an alternate mapper path.
 * No caller-owned object is frozen or changed, and own accessors are not run.
 * Reflection can invoke Proxy traps; this is not a sandbox for arbitrary JS. */
function fields(
  input: unknown,
  allowed: readonly string[],
): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new KnowledgeDomainError('Knowledge request requires a data object.');
  const captured: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const property = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      !allowed.includes(key) ||
      !property ||
      !('value' in property)
    )
      throw new KnowledgeDomainError(
        'Knowledge request contains unsupported fields.',
      );
    captured[key] = property.value;
  }
  return captured;
}

/** Dense ordinary arrays only, including arrays produced by DTO transformation.
 * Inspect own descriptors, never the supplied iterator or indexed getters.
 * The key count is checked before any length-driven loop, rejecting huge sparse
 * lengths without imposing an arbitrary maximum on a valid dense array.
 * Custom prototypes (including inherited custom iterators) are unsupported. */
function originEntries(input: unknown): unknown[] {
  if (!Array.isArray(input) || Object.getPrototypeOf(input) !== Array.prototype)
    throw new KnowledgeDomainError(
      'Initial origins require an ordinary array.',
    );
  const length = Object.getOwnPropertyDescriptor(input, 'length');
  const keys = Reflect.ownKeys(input);
  if (
    !length ||
    !('value' in length) ||
    !Number.isSafeInteger(length.value) ||
    length.value < 1 ||
    keys.length !== length.value + 1 ||
    keys.some(
      (key) =>
        key !== 'length' &&
        (typeof key !== 'string' ||
          !/^(0|[1-9][0-9]*)$/.test(key) ||
          Number(key) >= length.value),
    )
  )
    throw new KnowledgeDomainError(
      'Initial origins require dense entries and no extra array properties.',
    );
  const captured: unknown[] = [];
  for (let index = 0; index < length.value; index++) {
    const entry = Object.getOwnPropertyDescriptor(input, String(index));
    if (!entry || !('value' in entry))
      throw new KnowledgeDomainError(
        'Initial origins require own data entries.',
      );
    captured.push(entry.value);
  }
  return captured;
}

/** Pure transport mapping into the ACTUAL merged application command. Caller
 * uses the existing global ValidationPipe first. Factory validation can fail
 * before application-scoped authorization; no HTTP error mapping is selected.
 * No authentication, Source lookup, transaction, admission or receipt is here. */
export function toCreateKnowledgeCommand(
  villageId: string,
  request: CreateKnowledgeRequest,
): CreateKnowledgeCommand {
  const body = fields(request, ['statement', 'origins', 'reason']);
  const village = VillageId.from(villageId);
  const statement = KnowledgeStatement.from(body.statement as string);
  const reason = requireNonBlank(body.reason, 'Knowledge change reason');
  const origins = originEntries(body.origins).map((raw) => {
    const origin = fields(raw, ['sourceId', 'locator', 'usageContext']);
    return Object.freeze({
      sourceId: SourceId.from(origin.sourceId as string),
      ...(origin.locator === undefined
        ? {}
        : { locator: requireNonBlank(origin.locator, 'Citation locator') }),
      ...(origin.usageContext === undefined
        ? {}
        : {
            usageContext: requireNonBlank(
              origin.usageContext,
              'Citation usage context',
            ),
          }),
    });
  });
  return Object.freeze({
    villageId: village,
    statement,
    origins: Object.freeze(origins),
    reason,
  });
}
