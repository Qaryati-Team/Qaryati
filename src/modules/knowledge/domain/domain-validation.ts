export class KnowledgeDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KnowledgeDomainError';
  }
}

export function requireNonBlank(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new KnowledgeDomainError(`${field} must not be blank.`);
  }
  return value;
}

/** Capture own data descriptors once, without invoking getters or Proxy get traps. */
export function captureData(
  input: unknown,
  allowedKeys: readonly string[],
): Record<string, unknown> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new KnowledgeDomainError(
      'Knowledge revision requires a plain data object.',
    );
  }
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new KnowledgeDomainError(
      'Knowledge revision requires a plain data object.',
    );
  }
  const captured: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (
      typeof key !== 'string' ||
      !allowedKeys.includes(key) ||
      !descriptor ||
      !('value' in descriptor)
    ) {
      throw new KnowledgeDomainError(
        'Knowledge revision requires supported data properties.',
      );
    }
    captured[key] = descriptor.value;
  }
  return captured;
}
