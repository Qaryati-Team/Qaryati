export class VillageDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VillageDomainError';
  }
}

export function requireNonBlank(value: string, field: string): string {
  if (value.trim().length === 0) {
    throw new VillageDomainError(`${field} must not be blank.`);
  }

  return value;
}
