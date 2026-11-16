export class SourceDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SourceDomainError';
  }
}

export function requireNonBlank(value: string, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new SourceDomainError(`${field} must not be blank.`);
  }
  return value;
}

export function optionalNonBlank(
  value: string | undefined,
  field: string,
): string | undefined {
  return value === undefined ? undefined : requireNonBlank(value, field);
}

export function requirePositiveVersion(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new SourceDomainError(`${field} must be a positive safe integer.`);
  }
  return value;
}

/** Validate data properties before reading them; never invoke input accessors. */
export function requireRecord(
  value: unknown,
  keys: readonly string[],
  field: string,
): void {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new SourceDomainError(`${field} requires a plain data object.`);
  }
  const prototype = Object.getPrototypeOf(value);
  if (
    (prototype !== Object.prototype && prototype !== null) ||
    Reflect.ownKeys(value).some((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return (
        typeof key !== 'string' ||
        !keys.includes(key) ||
        !descriptor ||
        !('value' in descriptor)
      );
    })
  ) {
    throw new SourceDomainError(`${field} requires supported data properties.`);
  }
}
