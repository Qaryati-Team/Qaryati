import {
  GeographicRelationship,
  PlaceReference,
  VillageDomainError,
  VillageId,
} from '../src/modules/village/domain';

const origin = () => VillageId.from('village::synthetic/origin');
const target = () =>
  PlaceReference.create({
    designation: 'Synthetic Target Place',
    kind: 'city',
  });

const createRelationship = (
  overrides: Partial<{
    originVillageId: VillageId;
    targetPlace: PlaceReference;
    meaning: string;
    description: string | undefined;
  }> = {},
) =>
  GeographicRelationship.create({
    originVillageId: origin(),
    targetPlace: target(),
    meaning: 'near the eastern edge',
    ...overrides,
  });

describe('GeographicRelationship Domain Core', () => {
  it(
    'preserves the originating Village, target PlaceReference and supplied meaning',
    () => {
      const villageId = origin();
      const place = target();
      const relationship = GeographicRelationship.create({
        originVillageId: villageId,
        targetPlace: place,
        meaning: 'separated by a seasonal valley',
        description: 'Synthetic descriptive context',
      });

      expect(relationship.originVillageId).toBe(villageId);
      expect(relationship.targetPlace).toBe(place);
      expect(relationship.meaning).toBe('separated by a seasonal valley');
      expect(relationship.description).toBe('Synthetic descriptive context');
    },
  );

  it(
    'accepts descriptive meaning without imposing a fixed vocabulary',
    () => {
      const relationship = createRelationship({
        meaning: 'connected by a commonly used local route',
      });

      expect(relationship.meaning).toBe(
        'connected by a commonly used local route',
      );
    },
  );

  it(
    'preserves the exact supplied text instead of trimming or canonicalizing it',
    () => {
      const relationship = createRelationship({
        meaning: '  north-east of the reference point  ',
        description: '  synthetic note  ',
      });

      expect(relationship.meaning).toBe(
        '  north-east of the reference point  ',
      );
      expect(relationship.description).toBe('  synthetic note  ');
    },
  );

  it('allows the optional description to be absent', () => {
    const relationship = createRelationship();

    expect(relationship.description).toBeUndefined();
  });

  it('rejects blank meaning and a supplied blank description', () => {
    expect(() => createRelationship({ meaning: ' ' })).toThrow(
      'Geographic relationship meaning must not be blank.',
    );
    expect(() => createRelationship({ description: '   ' })).toThrow(
      'Geographic relationship description must not be blank.',
    );
  });

  it.each([null, undefined, [], 'invalid'])(
    'rejects malformed factory input %p',
    (input) => {
      expect(() => GeographicRelationship.create(input as never)).toThrow(
        new VillageDomainError(
          'Geographic relationship requires valid input.',
        ),
      );
    },
  );

  it('rejects a prototype-forged origin VillageId', () => {
    expect(() =>
      createRelationship({
        originVillageId: Object.freeze(
          Object.create(VillageId.prototype),
        ) as VillageId,
      }),
    ).toThrow(
      'Geographic relationship requires a valid origin VillageId.',
    );
  });

  it('rejects a prototype-forged target PlaceReference', () => {
    expect(() =>
      createRelationship({
        targetPlace: Object.freeze(
          Object.create(PlaceReference.prototype),
        ) as PlaceReference,
      }),
    ).toThrow(
      'Geographic relationship requires a valid target PlaceReference.',
    );
  });

  it('captures caller getters exactly once', () => {
    const villageId = origin();
    const place = target();
    const reads = {
      originVillageId: 0,
      targetPlace: 0,
      meaning: 0,
      description: 0,
    };
    const input = {
      get originVillageId() {
        reads.originVillageId += 1;
        return villageId;
      },
      get targetPlace() {
        reads.targetPlace += 1;
        return place;
      },
      get meaning() {
        reads.meaning += 1;
        return 'synthetic relationship';
      },
      get description() {
        reads.description += 1;
        return 'synthetic description';
      },
    };

    const relationship = GeographicRelationship.create(input);

    expect(relationship.meaning).toBe('synthetic relationship');
    expect(reads).toEqual({
      originVillageId: 1,
      targetPlace: 1,
      meaning: 1,
      description: 1,
    });
  });

  it('is immutable and factory-authenticated', () => {
    const relationship = createRelationship();

    expect(Object.isFrozen(relationship)).toBe(true);
    expect(GeographicRelationship.isFactoryCreated(relationship)).toBe(true);
    expect(
      GeographicRelationship.isFactoryCreated(
        Object.freeze(Object.create(GeographicRelationship.prototype)),
      ),
    ).toBe(false);
  });

  it(
    'does not invent distance, direction, coordinates or inverse relationships',
    () => {
      const relationship = createRelationship();

      expect(Object.keys(relationship).sort()).toEqual([
        'description',
        'meaning',
        'originVillageId',
        'targetPlace',
      ]);
      expect('distance' in relationship).toBe(false);
      expect('direction' in relationship).toBe(false);
      expect('coordinates' in relationship).toBe(false);
      expect('inverse' in relationship).toBe(false);
    },
  );
});
