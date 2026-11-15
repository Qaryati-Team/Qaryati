import {
  AdministrativeAffiliation,
  GeographicKnowledge,
  GeographicKnowledgeState,
  GeographicProximity,
  IdentityContextFact,
  IdentityContextKind,
  IdentityResolutionStatus,
  PlaceReference,
  requireNonBlank,
  Village,
  VillageDomainError,
  VillageGeography,
  VillageId,
  VillageIdentityContext,
  VillageName,
  VillageNameRole,
} from '../src/modules/village/domain';

const currentName = (text = 'Example Village') =>
  VillageName.create({ text, roles: [VillageNameRole.CurrentCommon] });

const resolvedContext = (description = 'Documented place context') =>
  VillageIdentityContext.resolved([
    { kind: IdentityContextKind.Place, description },
  ]);

const unknownGeography = () =>
  VillageGeography.create({
    administrativeAffiliation: AdministrativeAffiliation.unknown(),
    proximity: GeographicProximity.unknown(),
  });

const expectVillageDomainError = (
  operation: () => unknown,
  message: string,
): void => {
  let thrown: unknown;

  try {
    operation();
  } catch (error) {
    thrown = error;
  }

  expect(thrown).toBeInstanceOf(VillageDomainError);
  expect(thrown).toMatchObject({ message });
};

describe('Village Context Domain Core', () => {
  describe('VillageId', () => {
    it('accepts a supplied opaque identifier without assigning a format', () => {
      const id = VillageId.from('owner-supplied::village/alpha');

      expect(id.value).toBe('owner-supplied::village/alpha');
      expect(id.equals(VillageId.from('owner-supplied::village/alpha'))).toBe(
        true,
      );
    });

    it.each(['', '   '])(
      'rejects an unidentifiable blank value %p',
      (value) => {
        expect(() => VillageId.from(value)).toThrow(
          'VillageId must not be blank.',
        );
      },
    );

    it.each([null, undefined, 42, true, [], {}])(
      'rejects non-string nonblank input %p with a domain error',
      (value) => {
        expectVillageDomainError(
          () => requireNonBlank(value as string, 'Synthetic field'),
          'Synthetic field must not be blank.',
        );
      },
    );
  });

  describe('VillageName', () => {
    it('preserves overlapping roles and only supplied context', () => {
      const name = VillageName.create({
        text: 'Synthetic Name',
        roles: [
          VillageNameRole.CurrentCommon,
          VillageNameRole.English,
          VillageNameRole.Transliterated,
        ],
        context: { language: 'synthetic-language', script: 'synthetic-script' },
      });

      expect(name.roles).toEqual([
        VillageNameRole.CurrentCommon,
        VillageNameRole.English,
        VillageNameRole.Transliterated,
      ]);
      expect(name.context).toEqual({
        language: 'synthetic-language',
        script: 'synthetic-script',
        temporalContext: undefined,
      });
    });

    it('supports alternative and historical roles with optional temporal context', () => {
      const name = VillageName.create({
        text: 'Former Synthetic Name',
        roles: [VillageNameRole.Alternative, VillageNameRole.Historical],
        context: { temporalContext: 'documented synthetic period' },
      });

      expect(name.hasRole(VillageNameRole.Historical)).toBe(true);
      expect(name.context.temporalContext).toBe('documented synthetic period');
    });

    it('rejects blank text, missing roles and blank optional context', () => {
      expect(() =>
        VillageName.create({
          text: ' ',
          roles: [VillageNameRole.CurrentCommon],
        }),
      ).toThrow('Village name text must not be blank.');
      expect(() =>
        VillageName.create({ text: 'Synthetic', roles: [] }),
      ).toThrow('Village name must have at least one supported role.');
      expect(() =>
        VillageName.create({
          text: 'Synthetic',
          roles: [VillageNameRole.CurrentCommon],
          context: { language: ' ' },
        }),
      ).toThrow('Village name language must not be blank.');
      expect(() =>
        VillageName.create({
          text: 'Synthetic',
          roles: ['unsupported-role' as VillageNameRole],
        }),
      ).toThrow('Village name contains an unsupported role.');
    });

    it.each([null, undefined])(
      'rejects malformed factory input %p with a domain error',
      (input) => {
        expectVillageDomainError(
          () => VillageName.create(input as never),
          'Village name requires valid input.',
        );
      },
    );

    it('rejects malformed context with domain errors', () => {
      expectVillageDomainError(
        () =>
          VillageName.create({
            text: 'Synthetic',
            roles: [VillageNameRole.CurrentCommon],
            context: 'malformed' as never,
          }),
        'Village name context must be valid.',
      );
      expectVillageDomainError(
        () =>
          VillageName.create({
            text: 'Synthetic',
            roles: [VillageNameRole.CurrentCommon],
            context: { unsupported: 'value' } as never,
          }),
        'Village name context must be valid.',
      );
    });
  });

  describe('identity and admission', () => {
    it('admits a Village without an English name when current/common and context exist', () => {
      const village = Village.admit({
        id: VillageId.from('VA'),
        names: [currentName()],
        identityContext: resolvedContext(),
        geography: unknownGeography(),
      });

      expect(village.names).toHaveLength(1);
      expect(village.names[0].hasRole(VillageNameRole.English)).toBe(false);
    });

    it.each([null, undefined])(
      'rejects malformed aggregate input %p before dereferencing it',
      (input) => {
        expectVillageDomainError(
          () => Village.admit(input as never),
          'Village admission requires valid Village input.',
        );
      },
    );

    it('rejects malformed aggregate dependencies before using them', () => {
      expectVillageDomainError(
        () =>
          Village.admit({
            id: Object.create(VillageId.prototype) as VillageId,
            names: [currentName()],
            identityContext: resolvedContext(),
            geography: unknownGeography(),
          }),
        'Village admission requires a valid VillageId.',
      );
      expectVillageDomainError(
        () =>
          Village.admit({
            id: VillageId.from('invalid-context'),
            names: [currentName()],
            identityContext: { isResolved: true } as VillageIdentityContext,
            geography: unknownGeography(),
          }),
        'Village admission requires a valid VillageIdentityContext.',
      );
      expectVillageDomainError(
        () =>
          Village.admit({
            id: VillageId.from('invalid-geography'),
            names: [currentName()],
            identityContext: resolvedContext(),
            geography: {} as VillageGeography,
          }),
        'Village admission requires a valid VillageGeography.',
      );
    });

    it('rejects a frozen prototype-forged VillageId', () => {
      const forgedId = Object.freeze(
        Object.create(VillageId.prototype),
      ) as VillageId;

      expectVillageDomainError(
        () =>
          Village.admit({
            id: forgedId,
            names: [currentName()],
            identityContext: resolvedContext(),
            geography: unknownGeography(),
          }),
        'Village admission requires a valid VillageId.',
      );
    });

    it('rejects a frozen prototype-forged VillageIdentityContext', () => {
      const forgedContext = Object.freeze(
        Object.create(VillageIdentityContext.prototype),
      ) as VillageIdentityContext;

      expectVillageDomainError(
        () =>
          Village.admit({
            id: VillageId.from('forged-context'),
            names: [currentName()],
            identityContext: forgedContext,
            geography: unknownGeography(),
          }),
        'Village admission requires a valid VillageIdentityContext.',
      );
    });

    it('rejects a frozen prototype-forged VillageGeography', () => {
      const forgedGeography = Object.freeze(
        Object.create(VillageGeography.prototype),
      ) as VillageGeography;

      expectVillageDomainError(
        () =>
          Village.admit({
            id: VillageId.from('forged-geography'),
            names: [currentName()],
            identityContext: resolvedContext(),
            geography: forgedGeography,
          }),
        'Village admission requires a valid VillageGeography.',
      );
    });

    it('rejects a frozen prototype-forged VillageName', () => {
      const forgedName = Object.freeze(
        Object.assign(Object.create(VillageName.prototype), {
          text: 'Forged Synthetic Name',
          roles: Object.freeze([VillageNameRole.CurrentCommon]),
          context: Object.freeze({}),
        }),
      ) as VillageName;

      expectVillageDomainError(
        () =>
          Village.admit({
            id: VillageId.from('forged-name'),
            names: [forgedName],
            identityContext: resolvedContext(),
            geography: unknownGeography(),
          }),
        'Village admission requires valid VillageName values.',
      );
    });

    it('keeps same-name Villages distinct by stable identity and context', () => {
      const first = Village.admit({
        id: VillageId.from('VA'),
        names: [currentName()],
        identityContext: resolvedContext('Synthetic northern place context'),
        geography: unknownGeography(),
      });
      const second = Village.admit({
        id: VillageId.from('VB'),
        names: [currentName()],
        identityContext: resolvedContext('Synthetic southern place context'),
        geography: unknownGeography(),
      });

      expect(first.names[0].text).toBe(second.names[0].text);
      expect(first.sameIdentityAs(second)).toBe(false);
    });

    it('retains identity when documented names change', () => {
      const original = Village.admit({
        id: VillageId.from('stable-village'),
        names: [currentName('Earlier Synthetic Name')],
        identityContext: resolvedContext(),
        geography: unknownGeography(),
      });
      const later = Village.admit({
        id: VillageId.from('stable-village'),
        names: [
          currentName('Later Synthetic Name'),
          VillageName.create({
            text: 'Earlier Synthetic Name',
            roles: [VillageNameRole.Historical],
          }),
        ],
        identityContext: resolvedContext(),
        geography: unknownGeography(),
      });

      expect(original.sameIdentityAs(later)).toBe(true);
      expect(original.names[0].text).not.toBe(later.names[0].text);
    });

    it('represents ambiguity explicitly and rejects unresolved admission', () => {
      const unresolved = VillageIdentityContext.unresolved(
        'Cannot distinguish two synthetic same-name places',
      );

      expect(unresolved.status).toBe(IdentityResolutionStatus.Unresolved);
      expect(unresolved.facts).toEqual([]);
      expect(() =>
        Village.admit({
          id: VillageId.from('ambiguous'),
          names: [currentName()],
          identityContext: unresolved,
          geography: unknownGeography(),
        }),
      ).toThrow('Village admission requires resolved identifiable context.');
    });

    it('retains partial identity facts while keeping the context unresolved', () => {
      const partialFacts = [
        {
          kind: IdentityContextKind.Place,
          description: 'A supplied but insufficient place description',
        },
        {
          kind: IdentityContextKind.GeographicContext,
          description: 'A supplied, unverified regional clue',
        },
      ];
      const unresolved = VillageIdentityContext.unresolved(
        'Available evidence cannot distinguish two same-name places',
        partialFacts,
      );

      expect(unresolved.status).toBe(IdentityResolutionStatus.Unresolved);
      expect(unresolved.isResolved).toBe(false);
      expect(unresolved.unresolvedReason).toBe(
        'Available evidence cannot distinguish two same-name places',
      );
      expect(unresolved.facts).toEqual(partialFacts);
      expect(unresolved.facts).not.toBe(partialFacts);
      expect(Object.isFrozen(unresolved.facts)).toBe(true);
      expect(Object.isFrozen(unresolved.facts[0])).toBe(true);
      expect(() =>
        Village.admit({
          id: VillageId.from('ambiguous-with-partial-facts'),
          names: [currentName()],
          identityContext: unresolved,
          geography: unknownGeography(),
        }),
      ).toThrow('Village admission requires resolved identifiable context.');
    });

    it('validates partial facts and preserves the existing reason-first API', () => {
      const unresolvedWithoutFacts = VillageIdentityContext.unresolved(
        'Insufficient evidence',
      );
      expect(unresolvedWithoutFacts.facts).toEqual([]);

      expect(() =>
        VillageIdentityContext.unresolved('Insufficient evidence', [
          { kind: IdentityContextKind.Place, description: ' ' },
        ]),
      ).toThrow('Identity context description must not be blank.');
      expect(() =>
        VillageIdentityContext.unresolved(' ', [
          {
            kind: IdentityContextKind.Place,
            description: 'Some supplied context',
          },
        ]),
      ).toThrow('Unresolved identity reason must not be blank.');
      expect(() =>
        VillageIdentityContext.resolved([
          {
            kind: 'unsupported-kind' as IdentityContextKind,
            description: 'Some supplied context',
          },
        ]),
      ).toThrow('Identity context fact kind must be supported.');
    });

    it('rejects sparse or undefined identity facts and accepts valid facts', () => {
      const expectedMessage = 'Identity context fact kind must be supported.';

      expect(() =>
        VillageIdentityContext.resolved(new Array(1) as IdentityContextFact[]),
      ).toThrow(expectedMessage);
      expect(() =>
        VillageIdentityContext.resolved([
          undefined as unknown as IdentityContextFact,
        ]),
      ).toThrow(expectedMessage);

      const context = VillageIdentityContext.resolved([
        {
          kind: IdentityContextKind.AdministrativeAffiliation,
          description: 'Synthetic administrative context',
        },
      ]);

      expect(context.facts).toEqual([
        {
          kind: IdentityContextKind.AdministrativeAffiliation,
          description: 'Synthetic administrative context',
        },
      ]);
      expect(context.isResolved).toBe(true);
      expect(() => VillageIdentityContext.resolved([])).toThrow(
        'Resolved Village identity requires identifiable context.',
      );
    });

    it('rejects admission without a current/common name or identifiable context', () => {
      const englishOnly = VillageName.create({
        text: 'Example Village',
        roles: [VillageNameRole.English],
      });

      expect(() =>
        Village.admit({
          id: VillageId.from('VA'),
          names: [englishOnly],
          identityContext: resolvedContext(),
          geography: unknownGeography(),
        }),
      ).toThrow('Village admission requires at least one current/common name.');
      expect(() => VillageIdentityContext.resolved([])).toThrow(
        'Resolved Village identity requires identifiable context.',
      );
    });

    it('rejects sparse Village name collections at admission', () => {
      const names = new Array(2) as VillageName[];
      names[0] = currentName();

      expect(() =>
        Village.admit({
          id: VillageId.from('sparse-names'),
          names,
          identityContext: resolvedContext(),
          geography: unknownGeography(),
        }),
      ).toThrow('Village admission requires valid VillageName values.');
    });

    it('rejects undefined Village name values at admission', () => {
      expect(() =>
        Village.admit({
          id: VillageId.from('undefined-name'),
          names: [undefined as unknown as VillageName],
          identityContext: resolvedContext(),
          geography: unknownGeography(),
        }),
      ).toThrow('Village admission requires valid VillageName values.');
    });

    it('rejects an empty Village name collection at admission', () => {
      expect(() =>
        Village.admit({
          id: VillageId.from('empty-names'),
          names: [],
          identityContext: resolvedContext(),
          geography: unknownGeography(),
        }),
      ).toThrow('Village admission requires at least one current/common name.');
    });
  });

  describe('geographic knowledge', () => {
    it('keeps Unknown, Not Applicable and Not Verified distinct', () => {
      const candidatePlace = PlaceReference.create({
        designation: 'Synthetic Administrative Area',
      });

      expect(AdministrativeAffiliation.unknown().knowledge.state).toBe(
        GeographicKnowledgeState.Unknown,
      );
      expect(AdministrativeAffiliation.notApplicable().knowledge.state).toBe(
        GeographicKnowledgeState.NotApplicable,
      );
      const notVerified =
        AdministrativeAffiliation.notVerified(candidatePlace).knowledge;
      expect(notVerified.state).toBe(GeographicKnowledgeState.NotVerified);
      expect(notVerified.value).toBe(candidatePlace);
      expect(notVerified.hasSuppliedValue).toBe(true);
    });

    it('models affiliation separately from proximity without fabricated measurements', () => {
      const administrativeArea = PlaceReference.create({
        designation: 'Synthetic Administrative Area',
        kind: 'synthetic governorate context',
      });
      const nearbyPlace = PlaceReference.create({
        designation: 'Synthetic Nearby Place',
      });
      const geography = VillageGeography.create({
        administrativeAffiliation:
          AdministrativeAffiliation.known(administrativeArea),
        proximity: GeographicProximity.notVerified([nearbyPlace]),
      });

      expect(geography.administrativeAffiliation.knowledge.value).toBe(
        administrativeArea,
      );
      expect(geography.proximity.knowledge.value).toEqual([nearbyPlace]);
      expect(geography.proximity.knowledge.state).toBe(
        GeographicKnowledgeState.NotVerified,
      );
    });

    it('rejects blank place references and empty claimed proximity', () => {
      expect(() => PlaceReference.create({ designation: ' ' })).toThrow(
        'Place reference designation must not be blank.',
      );
      expect(() => GeographicProximity.known([])).toThrow(
        'Known or not-verified proximity requires a supplied place.',
      );
      expect(() => GeographicKnowledge.known(undefined)).toThrow(
        'Known or not-verified geography requires a supplied value.',
      );
      expect(() =>
        AdministrativeAffiliation.known({
          designation: 'Unvalidated plain object',
        } as PlaceReference),
      ).toThrow('Administrative affiliation requires a valid PlaceReference.');
      expect(() =>
        GeographicProximity.known([
          { designation: 'Unvalidated plain object' } as PlaceReference,
        ]),
      ).toThrow('Geographic proximity requires valid PlaceReference values.');
      expect(() =>
        VillageGeography.create({
          administrativeAffiliation: {} as AdministrativeAffiliation,
          proximity: GeographicProximity.unknown(),
        }),
      ).toThrow(
        'Village geography requires valid affiliation and proximity values.',
      );
    });

    it.each([null, undefined])(
      'rejects malformed PlaceReference input %p with a domain error',
      (input) => {
        expectVillageDomainError(
          () => PlaceReference.create(input as never),
          'Place reference requires valid input.',
        );
      },
    );

    it('rejects frozen prototype-forged nested geography values', () => {
      const forgedAffiliation = Object.freeze(
        Object.create(AdministrativeAffiliation.prototype),
      ) as AdministrativeAffiliation;
      const forgedProximity = Object.freeze(
        Object.create(GeographicProximity.prototype),
      ) as GeographicProximity;

      expectVillageDomainError(
        () =>
          VillageGeography.create({
            administrativeAffiliation: forgedAffiliation,
            proximity: GeographicProximity.unknown(),
          }),
        'Village geography requires valid affiliation and proximity values.',
      );
      expectVillageDomainError(
        () =>
          VillageGeography.create({
            administrativeAffiliation: AdministrativeAffiliation.unknown(),
            proximity: forgedProximity,
          }),
        'Village geography requires valid affiliation and proximity values.',
      );
    });

    it('rejects a frozen prototype-forged PlaceReference in affiliation', () => {
      const forgedPlace = Object.freeze(
        Object.assign(Object.create(PlaceReference.prototype), {
          designation: 'Forged Administrative Area',
        }),
      ) as PlaceReference;

      expectVillageDomainError(
        () => AdministrativeAffiliation.known(forgedPlace),
        'Administrative affiliation requires a valid PlaceReference.',
      );
    });

    it('rejects a frozen prototype-forged PlaceReference in proximity', () => {
      const forgedPlace = Object.freeze(
        Object.assign(Object.create(PlaceReference.prototype), {
          designation: 'Forged Nearby Place',
        }),
      ) as PlaceReference;

      expectVillageDomainError(
        () => GeographicProximity.known([forgedPlace]),
        'Geographic proximity requires valid PlaceReference values.',
      );
    });

    it('rejects sparse or undefined proximity places and accepts valid places', () => {
      const expectedMessage =
        'Geographic proximity requires valid PlaceReference values.';

      expect(() =>
        GeographicProximity.known(new Array(1) as PlaceReference[]),
      ).toThrow(expectedMessage);
      expect(() =>
        GeographicProximity.known([undefined as unknown as PlaceReference]),
      ).toThrow(expectedMessage);

      const place = PlaceReference.create({
        designation: 'Synthetic Nearby Place',
      });
      const proximity = GeographicProximity.known([place]);

      expect(proximity.knowledge.value).toEqual([place]);
      expect(Object.isFrozen(proximity.knowledge.value)).toBe(true);
    });

    it('captures a deeply immutable snapshot of supplied known geography', () => {
      const supplied = {
        administrativeArea: { designation: 'Synthetic Area' },
        labels: ['north'],
      };
      const known = GeographicKnowledge.known(supplied);

      supplied.administrativeArea.designation = 'Changed Area';
      supplied.labels.push('south');

      expect(known.value).toEqual({
        administrativeArea: { designation: 'Synthetic Area' },
        labels: ['north'],
      });
      expect(known.value).not.toBe(supplied);
      expect(Object.isFrozen(known.value)).toBe(true);
      expect(Object.isFrozen(known.value?.administrativeArea)).toBe(true);
      expect(Object.isFrozen(known.value?.labels)).toBe(true);
    });

    it('snapshots Not Verified values and retains immutable PlaceReference identity', () => {
      const place = PlaceReference.create({
        designation: 'Synthetic Candidate Place',
      });
      const suppliedPlaces = [place];
      const notVerified = GeographicKnowledge.notVerified(suppliedPlaces);

      suppliedPlaces.push(
        PlaceReference.create({ designation: 'Later Candidate Place' }),
      );

      expect(notVerified.value).not.toBe(suppliedPlaces);
      expect(notVerified.value).toHaveLength(1);
      expect(notVerified.value?.[0]).toBe(place);
      expect(Object.isFrozen(notVerified.value)).toBe(true);
    });

    it('rejects mutable internal-state objects and accessor-backed geographic data', () => {
      expect(() => GeographicKnowledge.known(new Map())).toThrow(
        'Known or not-verified geography requires plain data or an immutable PlaceReference.',
      );
      expect(() =>
        GeographicKnowledge.known({
          get designation() {
            return 'Synthetic Area';
          },
        }),
      ).toThrow(
        'Known or not-verified geography requires plain data or an immutable PlaceReference.',
      );
    });

    it('preserves circular references in immutable geographic snapshots', () => {
      const supplied: { self?: unknown } = {};
      supplied.self = supplied;

      const known = GeographicKnowledge.known(supplied);

      expect(known.value?.self).toBe(known.value);
      expect(Object.isFrozen(known.value)).toBe(true);
    });
  });
});
