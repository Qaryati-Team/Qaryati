import { EvidenceAppendFailure } from './citation-evidence.ports';
import type { EvidenceHead } from './citation-evidence.ports';

/** Capture own data fields once. No accessors, coercion or repeated Proxy gets. */
export function captureEvidenceData(
  input: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Invalid evidence data.');
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== null && prototype !== Object.prototype)
    throw new Error('Invalid evidence data.');
  const captured: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const field = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      !keys.includes(key) ||
      !field ||
      !('value' in field)
    )
      throw new Error('Invalid evidence data.');
    captured[key] = field.value;
  }
  return captured;
}

/** PROPOSED head representation. 0 means empty evidence, never an event version.
 * A head is not proof of target existence, source adequacy or current authority.
 */
export function evidenceHead(input: unknown): EvidenceHead {
  const { meaningRevision, evidenceVersion } = captureEvidenceData(input, [
    'meaningRevision',
    'evidenceVersion',
  ]);
  if (
    typeof meaningRevision !== 'number' ||
    !Number.isSafeInteger(meaningRevision) ||
    meaningRevision < 1 ||
    typeof evidenceVersion !== 'number' ||
    !Number.isSafeInteger(evidenceVersion) ||
    evidenceVersion < 0
  )
    throw new Error('Invalid evidence head.');
  return Object.freeze({ meaningRevision, evidenceVersion });
}

export function nextEvidenceVersion(
  current: EvidenceHead,
  expected: EvidenceHead,
): number {
  const actual = evidenceHead(current);
  const requested = evidenceHead(expected);
  if (
    actual.meaningRevision !== requested.meaningRevision ||
    actual.evidenceVersion !== requested.evidenceVersion
  )
    throw new EvidenceAppendFailure('conflict');
  if (actual.evidenceVersion === Number.MAX_SAFE_INTEGER)
    throw new EvidenceAppendFailure('version-exhausted');
  return actual.evidenceVersion + 1;
}
