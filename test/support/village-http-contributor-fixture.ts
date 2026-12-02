import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { SessionIssuer } from '../../src/modules/identity/application/authentication';
import { IdentityStore } from '../../src/modules/identity/infrastructure/identity-store';
import { IdentityUnitOfWork } from '../../src/modules/identity/infrastructure/unit-of-work';

export const VILLAGE_HTTP_CREATION_SCOPE = {
  kind: 'creation',
  authorityScope: 'synthetic-http-scope',
} as const;

export async function addVillageHttpFixturePrincipal(source: DataSource) {
  const id = randomUUID();
  await source.query(
    'INSERT INTO iam_principal(id, kind, disabled) VALUES ($1, $2, false)',
    [id, 'human'],
  );
  return id;
}

export async function issueVillageHttpContributorFixture(
  source: DataSource,
  lifetimeMs: number,
) {
  const principalId = await addVillageHttpFixturePrincipal(source);
  await source.query(
    `INSERT INTO iam_authority
       (id, "principalId", responsibility, operation, permission, "informationType",
        scope, "validFrom", "expiresAt", revoked)
     VALUES ($1, $2, 'Contributor', 'Create Village Information', 'W',
       'Village Information', $3::jsonb, $4, $5, false)`,
    [
      randomUUID(),
      principalId,
      JSON.stringify(VILLAGE_HTTP_CREATION_SCOPE),
      new Date(Date.now() - 1000),
      new Date(Date.now() + lifetimeMs),
    ],
  );
  const issuer = new SessionIssuer(
    new IdentityStore(source, new IdentityUnitOfWork(source)),
    () => true,
  );
  return { principalId, ...(await issuer.issue(principalId, lifetimeMs)) };
}
