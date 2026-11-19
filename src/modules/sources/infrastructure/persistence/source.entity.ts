import { EntitySchema } from 'typeorm';

interface ProtectedSourceRow {
  id: string;
  originType: string;
  originContext: string;
  title: string | null;
}

/** Infrastructure only. All descriptor columns are excluded from default reads.
 * Even id is NOT an approved public field. No contacts/rights/locators stored.
 */
export const ProtectedSourceEntity = new EntitySchema<ProtectedSourceRow>({
  name: 'ProtectedSourceRow',
  tableName: 'information_source',
  columns: {
    id: { type: 'text', primary: true },
    originType: { name: 'origin_type', type: 'text', select: false },
    originContext: { name: 'origin_context', type: 'text', select: false },
    title: { type: 'text', nullable: true, select: false },
  },
});
