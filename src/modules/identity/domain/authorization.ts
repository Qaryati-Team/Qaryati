export const OPERATIONS = [
  'View Village Knowledge',
  'Search / Filter / Sort / Page',
  'Retrieve Population History',
  'Create Village Information',
  'Edit Village / Geography / Economy',
  'Add / Correct Population',
  'Maintain Historical Knowledge',
  'Maintain Source Attribution',
  'Verify Information',
  'Standalone Manual Conflict Resolution',
  'Retire Information',
  'Inspect Protected Audit Evidence',
  'Manage Access Assignments',
  'Standalone External Enrichment',
] as const;
export type Operation = (typeof OPERATIONS)[number];
export type Permission = 'R' | 'W' | 'V' | 'S' | 'T_C' | 'G' | 'D' | 'N';
export type Responsibility = 'Contributor' | 'Verifier' | 'Access Maintainer';
export type InformationType =
  | 'Village Information'
  | 'Population Information'
  | 'Historical Knowledge'
  | 'Source Attribution'
  | 'Access Assignment';
export const INFORMATION_TYPES: readonly InformationType[] = [
  'Village Information',
  'Population Information',
  'Historical Knowledge',
  'Source Attribution',
  'Access Assignment',
];
export type AuthorizationScope =
  | { readonly kind: 'village'; readonly villageId: string }
  | {
      readonly kind: 'object';
      readonly villageId: string;
      readonly objectType: string;
      readonly objectId: string;
    }
  | { readonly kind: 'creation'; readonly authorityScope: string }
  | {
      readonly kind: 'evidence';
      readonly villageId: string;
      readonly objectType: string;
      readonly objectId: string;
      readonly fields: readonly string[];
    };
export interface PolicyRequest {
  readonly operation: Operation;
  readonly permission: Permission;
  readonly informationType: InformationType;
  readonly scope: AuthorizationScope;
}
export interface EffectiveAuthority extends PolicyRequest {
  readonly id: string;
  readonly principalId: string;
  readonly responsibility: Responsibility;
  readonly validFrom: number;
  readonly expiresAt: number;
  readonly revoked: boolean;
  // These references are not proof of real U01 approval. Live privileged use remains disabled.
  readonly approval?: {
    readonly approver: string;
    readonly executor: string;
    readonly recipient: string;
    readonly evidence: string;
    readonly delegation: string;
  };
}
export type PolicyResult =
  { readonly effect: 'allow' } | { readonly effect: 'deny' };
export class AuthorizationDeniedError extends Error {
  constructor() {
    super('Authorization denied.');
    this.name = 'AuthorizationDeniedError';
  }
}
export function permissionFor(
  operation: Operation,
  profile: 'Consumer' | Responsibility,
): Permission {
  const row = OPERATIONS.indexOf(operation);
  if (row < 0) return 'D';
  if (row < 3) return 'R';
  if (row === 9 || row === 13) return 'N';
  if (row === 11) return profile === 'Consumer' ? 'D' : 'G';
  if (row === 8) return profile === 'Verifier' ? 'V' : 'D';
  if (row === 10) return profile === 'Contributor' ? 'T_C' : 'D';
  if (row === 12) return profile === 'Access Maintainer' ? 'S' : 'D';
  return profile === 'Contributor' ? 'W' : 'D';
}
const nonblank = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
export function validScope(scope: AuthorizationScope): boolean {
  if (!scope || typeof scope !== 'object') return false;
  const keys: Record<string, readonly string[]> = {
    creation: ['kind', 'authorityScope'],
    village: ['kind', 'villageId'],
    object: ['kind', 'villageId', 'objectType', 'objectId'],
    evidence: ['kind', 'villageId', 'objectType', 'objectId', 'fields'],
  };
  const allowed = keys[scope.kind];
  if (!allowed || Object.keys(scope).some((key) => !allowed.includes(key)))
    return false;
  switch (scope.kind) {
    case 'creation':
      return nonblank(scope.authorityScope);
    case 'village':
      return nonblank(scope.villageId);
    case 'object':
      return (
        nonblank(scope.villageId) &&
        nonblank(scope.objectType) &&
        nonblank(scope.objectId)
      );
    case 'evidence':
      return (
        nonblank(scope.villageId) &&
        nonblank(scope.objectType) &&
        nonblank(scope.objectId) &&
        Array.isArray(scope.fields) &&
        scope.fields.length > 0 &&
        new Set(scope.fields).size === scope.fields.length &&
        Array.from(scope.fields).every(nonblank)
      );
    default:
      return false;
  }
}
export function sameScope(
  a: AuthorizationScope,
  b: AuthorizationScope,
): boolean {
  if (!validScope(a) || !validScope(b) || a.kind !== b.kind) return false;
  if (a.kind === 'creation' && b.kind === 'creation')
    return a.authorityScope === b.authorityScope;
  if (a.kind === 'village' && b.kind === 'village')
    return a.villageId === b.villageId;
  if (
    (a.kind === 'object' && b.kind === 'object') ||
    (a.kind === 'evidence' && b.kind === 'evidence')
  ) {
    return (
      a.villageId === b.villageId &&
      a.objectType === b.objectType &&
      a.objectId === b.objectId &&
      (a.kind !== 'evidence' ||
        b.kind !== 'evidence' ||
        (a.fields.length === b.fields.length &&
          a.fields.every((f) => b.fields.includes(f))))
    );
  }
  return false;
}
export function validRequest(request: PolicyRequest): boolean {
  if (
    !request ||
    !OPERATIONS.includes(request.operation) ||
    !INFORMATION_TYPES.includes(request.informationType) ||
    !validScope(request.scope)
  )
    return false;
  if (request.operation === 'Create Village Information')
    return (
      request.informationType === 'Village Information' &&
      request.scope.kind === 'creation'
    );
  if (request.scope.kind === 'creation') return false;
  if (
    request.operation === 'Add / Correct Population' ||
    request.operation === 'Retrieve Population History'
  )
    return request.informationType === 'Population Information';
  if (request.operation === 'Maintain Historical Knowledge')
    return request.informationType === 'Historical Knowledge';
  if (
    request.operation === 'Edit Village / Geography / Economy' ||
    request.operation === 'View Village Knowledge'
  )
    return request.informationType === 'Village Information';
  if (request.operation === 'Inspect Protected Audit Evidence')
    return request.scope.kind === 'evidence';
  if (request.operation === 'Manage Access Assignments')
    return (
      request.informationType === 'Access Assignment' &&
      request.scope.kind === 'object'
    );
  if (request.operation === 'Verify Information')
    return request.scope.kind === 'object';
  return true;
}

/** Pure exact-match predicate. Session trust, independence and transaction consistency are application obligations. */
export function matchingAuthority(
  request: PolicyRequest,
  grant: EffectiveAuthority,
  principalId: string,
  now: number,
): boolean {
  if (
    !grant ||
    !['Contributor', 'Verifier', 'Access Maintainer'].includes(
      grant.responsibility,
    )
  )
    return false;
  if (
    !validRequest(request) ||
    !grant ||
    !Number.isFinite(now) ||
    grant.revoked !== false ||
    !nonblank(grant.id) ||
    !nonblank(grant.principalId) ||
    !Number.isFinite(grant.validFrom) ||
    !Number.isFinite(grant.expiresAt) ||
    grant.validFrom > now ||
    grant.expiresAt <= now
  )
    return false;
  if (
    grant.principalId !== principalId ||
    grant.operation !== request.operation ||
    grant.permission !== request.permission ||
    grant.informationType !== request.informationType ||
    !sameScope(grant.scope, request.scope)
  )
    return false;
  if (
    ['D', 'N', 'R'].includes(request.permission) ||
    permissionFor(request.operation, grant.responsibility) !==
      request.permission
  )
    return false;
  if (['S', 'T_C', 'G'].includes(request.permission)) {
    const p = grant.approval;
    if (
      !p ||
      ![p.approver, p.executor, p.recipient, p.evidence, p.delegation].every(
        nonblank,
      ) ||
      p.approver === p.executor ||
      p.approver === p.recipient ||
      p.recipient !== principalId
    )
      return false;
  }
  return true;
}
