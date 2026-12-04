import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { VillageListQuery } from '../../application/village-read';

const allowed = ['q', 'name', 'sort', 'limit', 'cursor'];

function optionalText(value: unknown): string | null {
  if (value === undefined) return null;
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > 120 ||
    value.includes('\0')
  )
    throw new BadRequestException();
  return value.trim();
}

function queryFingerprint({
  q,
  name,
  sort,
  limit,
}: Omit<VillageListQuery, 'offset'>): string {
  return createHash('sha256')
    .update(JSON.stringify([q, name, sort, limit]))
    .digest('base64url');
}

export function parseVillageListQuery(
  raw: Readonly<Record<string, unknown>>,
): VillageListQuery {
  if (Object.keys(raw).some((key) => !allowed.includes(key)))
    throw new BadRequestException();

  const q = optionalText(raw.q);
  const name = optionalText(raw.name);
  const sort = raw.sort ?? 'id';
  const requestedLimit = raw.limit ?? '25';
  if (
    (sort !== 'id' && sort !== 'name' && sort !== '-name') ||
    typeof requestedLimit !== 'string' ||
    !/^(?:[1-9][0-9]?|100)$/.test(requestedLimit)
  )
    throw new BadRequestException();

  const limit = Number(requestedLimit);
  const controls = { q, name, sort, limit } as const;
  const cursor = raw.cursor;
  if (cursor === undefined) return { ...controls, offset: 0 };

  const match =
    typeof cursor === 'string' &&
    /^([1-9][0-9]{0,15})\.([A-Za-z0-9_-]{43})$/.exec(cursor);
  if (!match || match[2] !== queryFingerprint(controls))
    throw new BadRequestException();
  const offset = Number(match[1]);
  if (!Number.isSafeInteger(offset + limit) || offset % limit !== 0)
    throw new BadRequestException();
  return { ...controls, offset };
}

export function villagePageCursor(query: VillageListQuery): string {
  return `${query.offset + query.limit}.${queryFingerprint(query)}`;
}
