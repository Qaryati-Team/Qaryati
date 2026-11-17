import { Column, Entity, PrimaryColumn } from 'typeorm';
import type {
  AuthorizationScope,
  EffectiveAuthority,
  InformationType,
  Operation,
  Permission,
  Responsibility,
} from '../domain/authorization';

@Entity('iam_principal')
export class PrincipalEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column('varchar') kind!: 'human' | 'client';
  @Column('boolean', { default: false }) disabled!: boolean;
}
@Entity('iam_session')
export class SessionEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column('uuid') principalId!: string;
  @Column('varchar', { length: 64, unique: true, select: false })
  digest!: string;
  @Column('timestamptz') expiresAt!: Date;
  @Column('timestamptz', { nullable: true }) revokedAt!: Date | null;
}
/** Development representation only; no grant-management API or operational seeds. */
@Entity('iam_authority')
export class AuthorityEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column('uuid') principalId!: string;
  @Column('varchar') responsibility!: Responsibility;
  @Column('varchar') operation!: Operation;
  @Column('varchar') permission!: Permission;
  @Column('varchar') informationType!: InformationType;
  @Column('jsonb') scope!: AuthorizationScope;
  @Column('timestamptz') validFrom!: Date;
  @Column('timestamptz') expiresAt!: Date;
  @Column('boolean', { default: false }) revoked!: boolean;
  @Column('jsonb', { nullable: true }) approval!:
    EffectiveAuthority['approval'] | null;
}
export const IDENTITY_ENTITIES = [
  PrincipalEntity,
  SessionEntity,
  AuthorityEntity,
];
