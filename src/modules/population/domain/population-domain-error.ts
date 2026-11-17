export class PopulationDomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PopulationDomainError';
  }
}

export function requirePopulationNonBlank(
  value: string,
  field: string,
): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new PopulationDomainError(`${field} must not be blank.`);
  }

  return value;
}
