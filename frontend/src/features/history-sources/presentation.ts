/** Local presentation DTOs, NOT accepted backend/publication contracts.
 * Only an authorized upstream projection may supply permitted text in future.
 * UI flags/factories cannot establish grants, rights or field classification.
 * Raw backend records are intentionally rejected; no object spreads into DOM.
 */
export type PermittedText = Readonly<{ visibility: 'permitted'; text: string }>;
export type CitationPresentation =
  | Readonly<{
      state: 'attributed';
      visibility: 'permitted';
      title?: string;
      reference?: string;
      locator?: string;
      metadata: 'restricted' | 'not-provided';
    }>
  | Readonly<{ state: 'unknown' | 'missing' | 'restricted' | 'unavailable' }>;

export type HistoryPresentation = Readonly<{
  visibility: 'permitted';
  heading: string;
  summary?: PermittedText;
  origin?: PermittedText;
  uncertainty: 'uncertain' | 'disputed' | 'not-assessed';
  evidence: 'unreviewed' | 'unresolved' | 'conflicting';
  revision?: number;
  citations: readonly CitationPresentation[];
}>;

const citations = new WeakSet<object>();
const histories = new WeakSet<object>();

function data(
  input: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Invalid presentation');
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null)
    throw new Error('Invalid presentation');
  const result: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const field = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      !keys.includes(key) ||
      !field ||
      !('value' in field)
    )
      throw new Error('Invalid presentation');
    result[key] = field.value;
  }
  return result;
}

function text(input: unknown): string {
  if (typeof input !== 'string' || !input.trim())
    throw new Error('Invalid presentation text');
  return input;
}

function permitted(input: unknown): PermittedText | undefined {
  if (input === undefined) return undefined;
  const value = data(input, ['visibility', 'text']);
  if (value.visibility !== 'permitted') throw new Error('Text not permitted');
  return Object.freeze({ visibility: 'permitted', text: text(value.text) });
}

/** Fails closed; absence of an explicit permitted projection is not approval. */
export function createCitationPresentation(
  input: unknown,
): CitationPresentation {
  const value = data(input, [
    'state',
    'visibility',
    'title',
    'reference',
    'locator',
    'metadata',
  ]);
  let result: CitationPresentation;
  if (value.state === 'attributed' && value.visibility === 'permitted') {
    if (
      value.metadata !== undefined &&
      value.metadata !== 'restricted' &&
      value.metadata !== 'not-provided'
    )
      throw new Error('Invalid metadata projection');
    result = Object.freeze({
      state: 'attributed',
      visibility: 'permitted',
      ...(value.title === undefined ? {} : { title: text(value.title) }),
      ...(value.reference === undefined
        ? {}
        : { reference: text(value.reference) }),
      ...(value.locator === undefined ? {} : { locator: text(value.locator) }),
      metadata:
        value.metadata === 'not-provided' ? 'not-provided' : 'restricted',
    });
  } else if (
    ['unknown', 'missing', 'restricted', 'unavailable'].includes(
      value.state as string,
    ) &&
    Object.keys(value).length === 1
  ) {
    result = Object.freeze({
      state: value.state as
        'unknown' | 'missing' | 'restricted' | 'unavailable',
    });
  } else throw new Error('Invalid citation projection');
  citations.add(result);
  return result;
}

export function isCitationPresentation(
  value: unknown,
): value is CitationPresentation {
  return typeof value === 'object' && value !== null && citations.has(value);
}

export function createHistoryPresentation(input: unknown): HistoryPresentation {
  const value = data(input, [
    'visibility',
    'heading',
    'summary',
    'origin',
    'uncertainty',
    'evidence',
    'revision',
    'citations',
  ]);
  if (
    value.visibility !== 'permitted' ||
    !['uncertain', 'disputed', 'not-assessed'].includes(
      value.uncertainty as string,
    ) ||
    !['unreviewed', 'unresolved', 'conflicting'].includes(
      value.evidence as string,
    )
  )
    throw new Error('Invalid history projection');
  if (
    value.revision !== undefined &&
    (!Number.isSafeInteger(value.revision) || (value.revision as number) < 1)
  )
    throw new Error('Invalid revision');
  if (!Array.isArray(value.citations))
    throw new Error('Citation projection required');
  const citationItems = Array.from(value.citations, (item) => {
    if (!isCitationPresentation(item))
      throw new Error('Invalid citation projection');
    return item;
  });
  const result: HistoryPresentation = Object.freeze({
    visibility: 'permitted',
    heading: text(value.heading),
    summary: permitted(value.summary),
    origin: permitted(value.origin),
    uncertainty: value.uncertainty as HistoryPresentation['uncertainty'],
    evidence: value.evidence as HistoryPresentation['evidence'],
    ...(value.revision === undefined
      ? {}
      : { revision: value.revision as number }),
    citations: Object.freeze(citationItems),
  });
  histories.add(result);
  return result;
}

export function isHistoryPresentation(
  value: unknown,
): value is HistoryPresentation {
  return typeof value === 'object' && value !== null && histories.has(value);
}
