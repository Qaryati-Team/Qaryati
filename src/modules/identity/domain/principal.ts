/** Recognized account state, separate from runtime authentication provenance. */
export class Principal {
  private constructor(
    readonly id: string,
    readonly kind: 'human' | 'client',
    readonly disabled: boolean,
  ) {
    Object.freeze(this);
  }
  static from(
    id: string,
    kind: 'human' | 'client',
    disabled: boolean,
  ): Principal {
    if (
      typeof id !== 'string' ||
      !id.trim() ||
      !['human', 'client'].includes(kind) ||
      typeof disabled !== 'boolean'
    )
      throw new Error('Invalid principal state.');
    return new Principal(id, kind, disabled);
  }
}
