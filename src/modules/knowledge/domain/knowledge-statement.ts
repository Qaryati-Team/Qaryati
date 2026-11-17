import { requireNonBlank } from './domain-validation';

const statements = new WeakSet<object>();

/** Supplied meaning text; structural validity does not establish historical truth. */
export class KnowledgeStatement {
  private constructor(readonly text: string) {
    Object.freeze(this);
  }

  static from(text: string): KnowledgeStatement {
    const statement = new KnowledgeStatement(
      requireNonBlank(text, 'Knowledge statement'),
    );
    statements.add(statement);
    return statement;
  }

  static isFactoryCreated(value: unknown): value is KnowledgeStatement {
    return typeof value === 'object' && value !== null && statements.has(value);
  }
}
