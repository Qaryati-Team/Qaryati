import {
  PopulationCoverage,
  PopulationDefinition,
  PopulationDomainError,
} from '../src/modules/population/domain';

describe('Population Definition and Coverage Domain', () => {
  describe('PopulationDefinition', () => {
    it('preserves a valid supplied definition without inventing a taxonomy', () => {
      const definition = PopulationDefinition.from('usual-resident population');

      expect(definition.value).toBe('usual-resident population');
      expect(PopulationDefinition.isFactoryCreated(definition)).toBe(true);
    });

    it('uses exact supplied meaning for deterministic equality', () => {
      const first = PopulationDefinition.from('usual-resident population');
      const same = PopulationDefinition.from('usual-resident population');
      const different = PopulationDefinition.from('de facto population');

      expect(first.equals(same)).toBe(true);
      expect(first.equals(different)).toBe(false);
    });

    it.each([null, undefined, 42, true, [], {}, { value: 'residents' }])(
      'rejects malformed runtime input %p',
      (input) => {
        expect(() =>
          PopulationDefinition.from(input as unknown as string),
        ).toThrow(
          new PopulationDomainError('Population definition must not be blank.'),
        );
      },
    );

    it.each(['', ' ', '\t\r\n'])(
      'rejects blank supplied meaning %p',
      (input) => {
        expect(() => PopulationDefinition.from(input)).toThrow(
          new PopulationDomainError('Population definition must not be blank.'),
        );
      },
    );

    it('rejects prototype, spread and Proxy forgeries', () => {
      const authentic = PopulationDefinition.from('usual-resident population');
      const prototypeForgery = Object.freeze(
        Object.create(PopulationDefinition.prototype),
      );
      const spreadForgery = Object.freeze({ ...authentic });
      const proxyForgery = new Proxy(authentic, {});

      expect(PopulationDefinition.isFactoryCreated(prototypeForgery)).toBe(
        false,
      );
      expect(PopulationDefinition.isFactoryCreated(spreadForgery)).toBe(false);
      expect(PopulationDefinition.isFactoryCreated(proxyForgery)).toBe(false);
    });

    it('does not read a stateful getter from invalid structured input', () => {
      let reads = 0;
      const input = Object.defineProperty({}, 'value', {
        get: () => {
          reads += 1;
          return reads === 1 ? 'validated meaning' : 'substituted meaning';
        },
      });

      expect(() =>
        PopulationDefinition.from(input as unknown as string),
      ).toThrow(
        new PopulationDomainError('Population definition must not be blank.'),
      );
      expect(reads).toBe(0);
    });

    it('does not access a Proxy object while rejecting it', () => {
      let propertyReads = 0;
      const input = new Proxy(
        { value: 'validated meaning' },
        {
          get: (target, property, receiver) => {
            propertyReads += 1;
            return Reflect.get(target, property, receiver);
          },
        },
      );

      expect(() =>
        PopulationDefinition.from(input as unknown as string),
      ).toThrow(
        new PopulationDomainError('Population definition must not be blank.'),
      );
      expect(propertyReads).toBe(0);
    });

    it('is immutable after factory creation', () => {
      const definition = PopulationDefinition.from('usual-resident population');

      expect(Object.isFrozen(definition)).toBe(true);
      expect(Reflect.set(definition, 'value', 'changed')).toBe(false);
      expect(definition.value).toBe('usual-resident population');
    });
  });

  describe('PopulationCoverage', () => {
    it('preserves a valid supplied coverage without inferring boundaries', () => {
      const coverage = PopulationCoverage.from('entire village boundary');

      expect(coverage.value).toBe('entire village boundary');
      expect(PopulationCoverage.isFactoryCreated(coverage)).toBe(true);
    });

    it('uses exact supplied coverage for deterministic equality', () => {
      const first = PopulationCoverage.from('entire village boundary');
      const same = PopulationCoverage.from('entire village boundary');
      const different = PopulationCoverage.from('registered households only');

      expect(first.equals(same)).toBe(true);
      expect(first.equals(different)).toBe(false);
    });

    it.each([null, undefined, 42, true, [], {}, { value: 'village' }])(
      'rejects malformed runtime input %p',
      (input) => {
        expect(() =>
          PopulationCoverage.from(input as unknown as string),
        ).toThrow(
          new PopulationDomainError('Population coverage must not be blank.'),
        );
      },
    );

    it.each(['', ' ', '\t\r\n'])(
      'rejects blank supplied coverage %p',
      (input) => {
        expect(() => PopulationCoverage.from(input)).toThrow(
          new PopulationDomainError('Population coverage must not be blank.'),
        );
      },
    );

    it('rejects prototype, spread and Proxy forgeries', () => {
      const authentic = PopulationCoverage.from('entire village boundary');
      const prototypeForgery = Object.freeze(
        Object.create(PopulationCoverage.prototype),
      );
      const spreadForgery = Object.freeze({ ...authentic });
      const proxyForgery = new Proxy(authentic, {});

      expect(PopulationCoverage.isFactoryCreated(prototypeForgery)).toBe(false);
      expect(PopulationCoverage.isFactoryCreated(spreadForgery)).toBe(false);
      expect(PopulationCoverage.isFactoryCreated(proxyForgery)).toBe(false);
    });

    it('does not read a stateful getter from invalid structured input', () => {
      let reads = 0;
      const input = Object.defineProperty({}, 'value', {
        get: () => {
          reads += 1;
          return reads === 1 ? 'validated coverage' : 'substituted coverage';
        },
      });

      expect(() => PopulationCoverage.from(input as unknown as string)).toThrow(
        new PopulationDomainError('Population coverage must not be blank.'),
      );
      expect(reads).toBe(0);
    });

    it('does not access a Proxy object while rejecting it', () => {
      let propertyReads = 0;
      const input = new Proxy(
        { value: 'validated coverage' },
        {
          get: (target, property, receiver) => {
            propertyReads += 1;
            return Reflect.get(target, property, receiver);
          },
        },
      );

      expect(() => PopulationCoverage.from(input as unknown as string)).toThrow(
        new PopulationDomainError('Population coverage must not be blank.'),
      );
      expect(propertyReads).toBe(0);
    });

    it('is immutable after factory creation', () => {
      const coverage = PopulationCoverage.from('entire village boundary');

      expect(Object.isFrozen(coverage)).toBe(true);
      expect(Reflect.set(coverage, 'value', 'changed')).toBe(false);
      expect(coverage.value).toBe('entire village boundary');
    });
  });
});
