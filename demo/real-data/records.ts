import type { EntityManager } from 'typeorm';
import {
  amendment,
  inventory,
  type ApprovedSource,
  type ApprovedVillage,
} from './inventory';

export const sources = new Map<string, ApprovedSource>();
for (const village of inventory) {
  for (const source of [
    ...village.sources,
    ...village.population.map((item) => item.source),
    ...village.claims.flatMap((claim) => claim.sources),
  ]) {
    const previous = sources.get(source.id);
    if (previous && sourceDescriptor(previous) !== sourceDescriptor(source)) {
      throw new Error('Conflicting approved source IDs.');
    }
    sources.set(source.id, source);
  }
}

export function sourceDescriptor(source: ApprovedSource) {
  return JSON.stringify({ ...source.citation, decision: amendment });
}

export async function sourceState(
  manager: EntityManager,
  source: ApprovedSource,
  actorId: string,
) {
  const [row] = await manager.query<
    { eligible: boolean; registered: boolean }[]
  >(
    `
    SELECT a.source_id IS NOT NULL AS registered,
      COALESCE(s.origin_type='publication' AND s.title=$2 AND s.origin_context=$3
        AND a.actor_id=$4 AND a.reason=$5 AND w.source_id IS NULL, false) AS eligible
    FROM information_source s
    LEFT JOIN real_coursework_source_audit a ON a.source_id=s.id
    LEFT JOIN real_coursework_withdrawn_source w ON w.source_id=s.id
    WHERE s.id=$1
  `,
    [
      source.id,
      source.citation.title,
      sourceDescriptor(source),
      actorId,
      amendment,
    ],
  );
  return row;
}

export async function permittedSources(
  manager: EntityManager,
  items: readonly ApprovedSource[],
  actorId: string,
) {
  for (const item of items) {
    if (!(await sourceState(manager, item, actorId))?.eligible) return false;
  }
  return true;
}

export function profile(village: ApprovedVillage) {
  const {
    claims: _claims,
    population: _population,
    sources,
    ...data
  } = village;
  void _claims;
  void _population;
  return { ...data, sourceIds: sources.map((source) => source.id) };
}

export async function villageState(
  manager: EntityManager,
  village: ApprovedVillage,
  actorId: string,
) {
  const [row] = await manager.query<{ admitted: boolean; eligible: boolean }[]>(
    `
    SELECT p.village_id IS NOT NULL AS admitted,
      COALESCE(p.approved_profile=$2::jsonb
        AND p.admitted_village = real_coursework_village_snapshot(v.id)
        AND (SELECT count(*) FROM change_audit_event e
             WHERE e.village_id=v.id AND e.action='VillageCreated' AND e.actor_id=$3 AND e.reason=$4)=1
        AND NOT EXISTS (SELECT 1 FROM change_audit_event e WHERE e.village_id=v.id AND e.action<>'VillageCreated'),
        false) AS eligible
    FROM village v LEFT JOIN real_coursework_village_profile p ON p.village_id=v.id WHERE v.id=$1
  `,
    [village.id, JSON.stringify(profile(village)), actorId, amendment],
  );
  return row;
}

export async function populationState(
  manager: EntityManager,
  village: ApprovedVillage,
  item: ApprovedVillage['population'][number],
  actorId: string,
) {
  const [row] = await manager.query<{ eligible: boolean }[]>(
    `
    SELECT COALESCE(
      o.village_id=$2 AND o.population_count=$3
      AND o.reference_period_state='known' AND o.reference_period_value=$4 AND o.reference_period_precision='year'
      AND o.definition=$5 AND o.coverage=$6 AND o.source_state='traceable' AND o.source_reference=$7 AND o.citation_context=$8
      AND r.revision_number=1 AND h.evidence_version=1
      AND (SELECT count(*) FROM population_d11_audit_event a
           WHERE a.observation_id=o.id AND a.actor_id=$9 AND a.reason=$10
             AND a.action='PopulationObservationAdmitted')=1
      AND EXISTS (SELECT 1 FROM population_citation_event c
                   JOIN population_d11_audit_event a ON a.citation_event_id=c.event_id
                   WHERE c.observation_id=o.id AND c.source_id=$7 AND c.actor_id=$9
                     AND c.evidence_version=1 AND c.reason=$10 AND a.reason=$10 AND a.actor_id=$9),
      false) AS eligible
    FROM population_observation o
    LEFT JOIN population_revision_head r ON r.observation_id=o.id
    LEFT JOIN population_citation_head h ON h.observation_id=o.id
    WHERE o.id=$1
  `,
    [
      item.id,
      village.id,
      item.count,
      item.year,
      populationDefinition(item),
      item.qualifier,
      item.source.id,
      item.source.citation.locator,
      actorId,
      amendment,
    ],
  );
  return row;
}

export function populationDefinition(
  item: ApprovedVillage['population'][number],
) {
  return item.valueKind + ': ' + item.basis;
}

export async function claimState(
  manager: EntityManager,
  village: ApprovedVillage,
  item: ApprovedVillage['claims'][number],
  actorId: string,
) {
  const [row] = await manager.query<{ eligible: boolean }[]>(
    `
    SELECT COALESCE(c.author_principal_id=$4 AND p.meaning_revision=1
      AND r.statement=$3 AND h.evidence_version=cardinality($5::text[])
      AND (SELECT count(*) FROM knowledge_claim_village v WHERE v.claim_id=c.id)=1
      AND EXISTS (SELECT 1 FROM knowledge_claim_village v WHERE v.claim_id=c.id AND v.village_id=$2)
      AND EXISTS (SELECT 1 FROM knowledge_d11_audit_event a WHERE a.claim_id=c.id
                   AND a.village_id=$2 AND a.actor_id=$4 AND a.reason=$7 AND a.action='KnowledgeClaimCreated')
      AND NOT EXISTS (SELECT 1 FROM knowledge_retirement t WHERE t.claim_id=c.id)
      AND (SELECT count(*) FROM knowledge_citation_event e
           JOIN knowledge_d11_audit_event a ON a.citation_event_id=e.event_id
           JOIN unnest($5::text[], $6::text[]) s(id, locator)
             ON s.id=e.source_id AND s.locator=e.locator
           WHERE e.claim_id=c.id AND e.village_id=$2 AND e.meaning_revision=1
             AND e.actor_id=$4 AND a.actor_id=$4 AND e.reason=$7 AND a.reason=$7)=cardinality($5::text[]),
      false) AS eligible
    FROM knowledge_claim c
    LEFT JOIN knowledge_current_meaning p ON p.claim_id=c.id
    LEFT JOIN knowledge_revision r ON r.claim_id=c.id AND r.meaning_revision=p.meaning_revision
    LEFT JOIN knowledge_citation_head h ON h.claim_id=c.id
    WHERE c.id=$1
  `,
    [
      item.id,
      village.id,
      claimStatement(item),
      actorId,
      item.sources.map(({ id }) => id),
      item.sources.map(({ citation }) => citation.locator),
      amendment,
    ],
  );
  return row;
}

export function claimStatement(item: ApprovedVillage['claims'][number]) {
  return item.topic + ' — ' + item.statement + ' (' + item.qualifier + ').';
}
