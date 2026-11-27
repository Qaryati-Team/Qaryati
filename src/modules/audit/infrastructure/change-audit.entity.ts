import { EntitySchema } from 'typeorm';
import type { VillageChangeAction } from '../../identity/application/important-change-evidence';

export interface ChangeAuditEventRow {
  id: string;
  actorId: string;
  action: VillageChangeAction;
  villageId: string;
  reason: string;
  occurredAt: Date;
}

/** Protected evidence: persistence is insert-only, with FK/retention rules in the migration. */
export const ChangeAuditEventEntity = new EntitySchema<ChangeAuditEventRow>({
  name: 'ChangeAuditEvent',
  tableName: 'change_audit_event',
  columns: {
    id: { type: 'uuid', primary: true },
    actorId: { name: 'actor_id', type: 'uuid' },
    action: { type: 'varchar', length: 64 },
    villageId: { name: 'village_id', type: 'text' },
    reason: { type: 'text' },
    occurredAt: {
      name: 'occurred_at',
      type: 'timestamptz',
      default: () => 'clock_timestamp()',
      insert: false,
      update: false,
    },
  },
});

export const AUDIT_ENTITIES = Object.freeze([ChangeAuditEventEntity]);
