import { createMember3FictionalDataset } from '../src/demo/member3-fictional-dataset';
import { Citation, SourceId } from '../src/modules/sources/domain';
import { VillageId } from '../src/modules/village/domain';
import { PopulationObservation } from '../src/modules/population/domain';

describe('Member 3 fictional coursework dataset', () => {
  it('uses deterministic native identities and internally consistent provenance', () => {
    const d = createMember3FictionalDataset();
    expect(d.villages).toHaveLength(3);
    expect(d.villages.map((v) => v.id.value)).toEqual(
      createMember3FictionalDataset().villages.map((v) => v.id.value),
    );
    const villages = new Set(d.villages.map((v) => v.id.value));
    const sources = new Set(d.sources.map((s) => s.id.value));
    expect(
      d.population.every(
        ({ observation, sourceId }) =>
          PopulationObservation.isFactoryCreated(observation) &&
          villages.has(observation.villageId.value) &&
          (sourceId === undefined || sources.has(sourceId.value)),
      ),
    ).toBe(true);
    for (const item of d.population) {
      if (item.sourceId) {
        expect(item.citation?.target.subjectId).toBe(item.observation.id.value);
        expect(item.citation?.target.meaningRevision).toBe(1);
        expect(item.citation?.sourceId).toBe(item.sourceId);
      } else expect(item.citation).toBeUndefined();
    }
    for (const row of d.knowledge) {
      expect(VillageId.isFactoryCreated(row.villageId)).toBe(true);
      expect(villages.has(row.villageId.value)).toBe(true);
      expect(Citation.isFactoryCreated(row.citation)).toBe(true);
      expect(SourceId.isFactoryCreated(row.citation.sourceId)).toBe(true);
      expect(sources.has(row.citation.sourceId.value)).toBe(true);
      expect(row.citation.target.subjectId).toBe(row.revision.claimId.value);
      expect(row.citation.target.meaningRevision).toBe(
        row.revision.meaningRevision,
      );
    }
  });
  it('retains incomplete and competing observations and both immutable revision citations', () => {
    const d = createMember3FictionalDataset();
    expect(d.population.some((p) => !p.observation.source.isTraceable)).toBe(
      true,
    );
    const competing = d.population.filter(
      (p) => p.observation.referencePeriod.value === '2010',
    );
    expect(competing).toHaveLength(2);
    expect(new Set(competing.map((p) => p.sourceId?.value)).size).toBe(2);
    const revisions = d.knowledge.filter(
      (k) => k.revision.claimId.value === 'fictional:knowledge/overview',
    );
    expect(revisions.map((r) => r.citation.target.meaningRevision)).toEqual([
      1, 2,
    ]);
    expect(
      revisions.every(
        (r) => Object.isFrozen(r.revision) && Object.isFrozen(r.citation),
      ),
    ).toBe(true);
  });
});
