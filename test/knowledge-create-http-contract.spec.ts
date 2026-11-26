import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DataSource } from 'typeorm';
import { configureApp } from '../src/config/configure-app';
import { KnowledgeAdmission } from '../src/modules/knowledge/application/knowledge-admission';
import { KnowledgeStatement } from '../src/modules/knowledge/domain';
import { KnowledgeDomainError } from '../src/modules/knowledge/domain/domain-validation';
import { toCreateKnowledgeCommand } from '../src/modules/knowledge/interface/http/create-knowledge.mapping';
import {
  CreateKnowledgeRequest,
  KnowledgeOriginRequest,
} from '../src/modules/knowledge/interface/http/create-knowledge.request';
import { SourceId } from '../src/modules/sources/domain';
import { VillageId } from '../src/modules/village/domain';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { PolicyDecision } from '../src/modules/identity/application/policy';

const villageId = 'synthetic:village/not-a-uuid';
const body = () => ({
  statement: 'Synthetic statement only',
  reason: 'Synthetic creation reason',
  origins: [
    {
      sourceId: 'synthetic:source/existing',
      locator: 'Synthetic page 2',
      usageContext: 'Synthetic attribution',
    },
  ],
});

// Obtain the ACTUAL global ValidationPipe from configureApp. No HTTP controller,
// app listener, weaker parallel pipe, IAM grant, database or provider is created.
function configuredPipe(): ValidationPipe {
  const useGlobalPipes = jest.fn();
  configureApp({
    setGlobalPrefix: jest.fn(),
    disable: jest.fn(),
    useGlobalPipes,
    useGlobalFilters: jest.fn(),
  } as unknown as NestExpressApplication);
  const pipe = useGlobalPipes.mock.calls[0][0] as ValidationPipe;
  expect(pipe).toBeInstanceOf(ValidationPipe);
  return pipe;
}
const validate = async (input: unknown): Promise<CreateKnowledgeRequest> =>
  configuredPipe().transform(input, {
    type: 'body',
    metatype: CreateKnowledgeRequest,
  });

async function rejectsField(input: unknown, field: string) {
  let failure: unknown;
  try {
    await validate(input);
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeInstanceOf(BadRequestException);
  const error = failure as BadRequestException;
  expect(error.getStatus()).toBe(400);
  const response = error.getResponse() as { message: string[] };
  expect(response.message).toEqual(
    expect.arrayContaining([expect.stringContaining(field)]),
  );
  expect(JSON.stringify(response)).not.toContain('Synthetic statement only');
  expect(JSON.stringify(response)).not.toContain('SYNTHETIC PRIVATE TITLE');
}

describe('PROPOSED Knowledge creation request contract; no implemented HTTP route', () => {
  it('maps the real configured DTO into a fresh factory-created CreateKnowledgeCommand', async () => {
    const raw = body(),
      input = await validate(raw);
    expect(input).toBeInstanceOf(CreateKnowledgeRequest);
    expect(input.origins[0]).toBeInstanceOf(KnowledgeOriginRequest);
    const command = toCreateKnowledgeCommand(villageId, input);
    expect(Object.keys(command).sort()).toEqual([
      'origins',
      'reason',
      'statement',
      'villageId',
    ]);
    expect(VillageId.isFactoryCreated(command.villageId)).toBe(true);
    expect(KnowledgeStatement.isFactoryCreated(command.statement)).toBe(true);
    expect(SourceId.isFactoryCreated(command.origins[0].sourceId)).toBe(true);
    expect(command.villageId.value).toBe(villageId);
    expect(command.statement.text).toBe(raw.statement);
    expect(command.reason).toBe(raw.reason);
    expect(command.origins[0]).toEqual({
      sourceId: SourceId.from(raw.origins[0].sourceId),
      locator: raw.origins[0].locator,
      usageContext: raw.origins[0].usageContext,
    });
    expect(command.origins).not.toBe(input.origins);
    expect(Object.isFrozen(command)).toBe(true);
    expect(Object.isFrozen(command.origins)).toBe(true);
    expect(Object.isFrozen(command.origins[0])).toBe(true);
    input.origins[0].locator = 'Changed later';
    input.statement = 'Changed later';
    raw.origins[0].sourceId = 'Changed raw';
    expect(command.origins[0].locator).toBe('Synthetic page 2');
    expect(command.origins[0].sourceId.value).toBe('synthetic:source/existing');
    expect(command.statement.text).toBe('Synthetic statement only');
  });
  it('accepts opaque identifiers and preserves text without normalization or fabricated optional fields', async () => {
    const input = await validate({
      statement: '  Synthetic supplied meaning  ',
      reason: '  Synthetic reason  ',
      origins: [{ sourceId: '  synthetic:source  ' }],
    });
    const mapped = toCreateKnowledgeCommand('  synthetic:village  ', input);
    expect(mapped.villageId.value).toBe('  synthetic:village  ');
    expect(mapped.origins[0].sourceId.value).toBe('  synthetic:source  ');
    expect(mapped.statement.text).toBe(input.statement);
    expect(mapped.reason).toBe(input.reason);
    expect(Object.keys(mapped.origins[0])).toEqual(['sourceId']);
    for (const field of ['evidenceVersion', 'recordedAt', 'kind'])
      expect(mapped).not.toHaveProperty(field);
  });
  it('preserves multiple supplied uses without deduplication or an invented maximum', async () => {
    const raw = body();
    raw.origins.push({
      ...raw.origins[0],
      locator: 'Synthetic competing page',
    });
    const mapped = toCreateKnowledgeCommand(villageId, await validate(raw));
    expect(mapped.origins).toHaveLength(2);
    expect(mapped.origins.map((x) => x.locator)).toEqual([
      'Synthetic page 2',
      'Synthetic competing page',
    ]);
  });
  it.each(['statement', 'origins', 'reason'] as const)(
    'rejects missing required %s',
    async (field) => {
      const raw: Record<string, unknown> = body();
      delete raw[field];
      await rejectsField(raw, field);
    },
  );
  it('requires existing sourceId on every origin', async () => {
    await rejectsField(
      { ...body(), origins: [{ locator: 'Synthetic page' }] },
      'sourceId',
    );
  });
  it.each([
    ['statement', 42],
    ['statement', null],
    ['statement', {}],
    ['statement', []],
    ['reason', false],
    ['reason', null],
    ['reason', {}],
    ['origins', null],
    ['origins', {}],
    ['origins', 'wrong'],
    ['origins', []],
    ['origins', [null]],
    ['origins', ['wrong']],
    ['origins', [[]]],
  ])('rejects wrong top-level or nested type %s (%#)', async (field, value) => {
    await rejectsField(
      { ...body(), [field as string]: value },
      field as string,
    );
  });
  it.each([
    ['sourceId', null],
    ['sourceId', 12],
    ['sourceId', {}],
    ['sourceId', []],
    ['locator', null],
    ['locator', false],
    ['locator', []],
    ['usageContext', null],
    ['usageContext', 12],
    ['usageContext', {}],
  ])('rejects wrong origin type %s (%#)', async (field, value) => {
    await rejectsField(
      {
        ...body(),
        origins: [{ ...body().origins[0], [field as string]: value }],
      },
      field as string,
    );
  });
  it.each([undefined, null, false, 7, 'wrong', [], [body()]])(
    'rejects non-object body (%#)',
    async (raw) => {
      await rejectsField(raw, 'statement');
    },
  );
  it.each([
    'actorId',
    'principalId',
    'role',
    'grant',
    'approval',
    'verified',
    'importance',
    'publication',
  ])('rejects caller authority %s at both levels', async (field) => {
    await rejectsField(
      { ...body(), [field]: 'SYNTHETIC SPOOF' },
      `property ${field} should not exist`,
    );
    await rejectsField(
      { ...body(), origins: [{ ...body().origins[0], [field]: true }] },
      `property ${field} should not exist`,
    );
  });
  it.each([
    'villageId',
    'claimId',
    'expectedRevision',
    'evidenceVersion',
    'recordedAt',
    'unknown',
  ])('rejects unsupported body field %s', async (field) => {
    await rejectsField(
      { ...body(), [field]: 'unsupported' },
      `property ${field} should not exist`,
    );
  });
  it.each(['kind', 'category'])(
    'does not accept proposed taxonomy %s',
    async (field) => {
      await rejectsField(
        { ...body(), [field]: 'history_overview' },
        `property ${field} should not exist`,
      );
    },
  );
  it.each(['source', 'descriptor', 'sourceRef', 'unknown'])(
    'rejects inline/alternate Source fields: %s',
    async (field) => {
      await rejectsField(
        {
          ...body(),
          origins: [
            {
              ...body().origins[0],
              [field]: { title: 'SYNTHETIC PRIVATE TITLE' },
            },
          ],
        },
        `property ${field} should not exist`,
      );
    },
  );
  it.each(['statement', 'reason', 'sourceId', 'locator', 'usageContext'])(
    'rejects blank %s using actual domain/application text invariants',
    async (field) => {
      const raw = body();
      if (field === 'statement' || field === 'reason') raw[field] = ' \t ';
      else Object.assign(raw.origins[0], { [field]: ' \t ' });
      const validated = await validate(raw);
      const expected = {
        statement: 'Knowledge statement',
        reason: 'Knowledge change reason',
        sourceId: 'SourceId',
        locator: 'Citation locator',
        usageContext: 'Citation usage context',
      }[field]!;
      expect(() => toCreateKnowledgeCommand(villageId, validated)).toThrow(
        expected,
      );
    },
  );
  it.each(['', '   ', null, 42, {}, []])(
    'rejects malformed path identity through VillageId.from (%#)',
    async (path) => {
      const validated = await validate(body());
      expect(() => toCreateKnowledgeCommand(path as string, validated)).toThrow(
        'VillageId',
      );
    },
  );
  it('does not silently whitelist extras or execute accessors when called directly', () => {
    expect(() =>
      toCreateKnowledgeCommand(villageId, {
        ...body(),
        approved: true,
      } as CreateKnowledgeRequest),
    ).toThrow('unsupported fields');
    expect(() =>
      toCreateKnowledgeCommand(villageId, {
        ...body(),
        origins: [{ ...body().origins[0], source: {} }],
      } as unknown as CreateKnowledgeRequest),
    ).toThrow('unsupported fields');
    const getter = jest.fn(() => 'SYNTHETIC PRIVATE');
    const raw = body();
    Object.defineProperty(raw, 'statement', { get: getter });
    expect(() => toCreateKnowledgeCommand(villageId, raw)).toThrow(
      KnowledgeDomainError,
    );
    expect(getter).not.toHaveBeenCalled();
  });
  it('rejects an indexed origin getter without executing it', () => {
    const raw = body(),
      getter = jest.fn(() => body().origins[0]);
    Object.defineProperty(raw.origins, '0', { get: getter, enumerable: true });
    expect(() => toCreateKnowledgeCommand(villageId, raw)).toThrow(
      'own data entries',
    );
    expect(getter).not.toHaveBeenCalled();
    expect(Object.getOwnPropertyDescriptor(raw.origins, '0')?.get).toBe(getter);
  });
  it.each(['function', 'accessor', 'inherited'] as const)(
    'rejects a custom array iterator (%s) without invoking or reading it',
    (mode) => {
      const raw = body(),
        iterator = jest.fn(() => [][Symbol.iterator]());
      const getter = jest.fn(() => iterator);
      if (mode === 'inherited') {
        Object.setPrototypeOf(
          raw.origins,
          Object.create(Array.prototype, {
            [Symbol.iterator]: { get: getter },
          }),
        );
      } else
        Object.defineProperty(
          raw.origins,
          Symbol.iterator,
          mode === 'accessor' ? { get: getter } : { value: iterator },
        );
      expect(() => toCreateKnowledgeCommand(villageId, raw)).toThrow(
        mode === 'inherited' ? 'ordinary array' : 'no extra array properties',
      );
      expect(iterator).not.toHaveBeenCalled();
      expect(getter).not.toHaveBeenCalled();
      expect(Object.isFrozen(raw.origins)).toBe(false);
    },
  );
  it.each([2, 4294967295])(
    'rejects sparse origins of length %i before length-driven iteration',
    (length) => {
      const raw = body();
      raw.origins.length = length;
      expect(() => toCreateKnowledgeCommand(villageId, raw)).toThrow(
        'dense entries',
      );
      expect(raw.origins.length).toBe(length);
      expect(Object.hasOwn(raw.origins, '1')).toBe(false);
    },
  );
  it.each(['extra', 'non-enumerable', 'symbol'] as const)(
    'rejects unexpected array property %s',
    (mode) => {
      const raw = body();
      Object.defineProperty(
        raw.origins,
        mode === 'symbol' ? Symbol('synthetic') : 'extra',
        {
          value: 'unsupported',
          enumerable: mode !== 'non-enumerable',
        },
      );
      expect(() => toCreateKnowledgeCommand(villageId, raw)).toThrow(
        'no extra array properties',
      );
      expect(Object.isFrozen(raw.origins)).toBe(false);
    },
  );
  it.each(['sourceId', 'locator', 'usageContext'] as const)(
    'rejects nested origin accessor %s without invoking it',
    (field) => {
      const raw = body(),
        getter = jest.fn(() => 'SYNTHETIC PRIVATE');
      Object.defineProperty(raw.origins[0], field, {
        get: getter,
        enumerable: true,
      });
      expect(() => toCreateKnowledgeCommand(villageId, raw)).toThrow(
        'unsupported fields',
      );
      expect(getter).not.toHaveBeenCalled();
    },
  );
  it('preserves dense JSON and DTO arrays, repeated sources, order and caller-owned mutability', async () => {
    const raw = JSON.parse(JSON.stringify(body())) as ReturnType<typeof body>;
    raw.origins.push({ ...raw.origins[0], locator: 'Second retained use' });
    for (const input of [raw, await validate(raw)]) {
      const before = JSON.stringify(input);
      const mapped = toCreateKnowledgeCommand(villageId, input);
      expect(mapped.origins.map((x) => x.sourceId.value)).toEqual([
        'synthetic:source/existing',
        'synthetic:source/existing',
      ]);
      expect(mapped.origins.map((x) => x.locator)).toEqual([
        'Synthetic page 2',
        'Second retained use',
      ]);
      expect(mapped.origins).not.toBe(input.origins);
      expect(Object.isFrozen(mapped.origins)).toBe(true);
      expect(mapped.origins.every(Object.isFrozen)).toBe(true);
      expect(JSON.stringify(input)).toBe(before);
      expect(Object.isFrozen(input)).toBe(false);
      expect(Object.isFrozen(input.origins)).toBe(false);
      expect(input.origins.every((origin) => !Object.isFrozen(origin))).toBe(
        true,
      );
    }
  });
  it('reflective Proxy traps are not a sandboxed input boundary', () => {
    const trap = jest.fn(() => {
      throw new Error('Synthetic Proxy trap');
    });
    const raw = body();
    raw.origins = new Proxy(raw.origins, { ownKeys: trap });
    expect(() => toCreateKnowledgeCommand(villageId, raw)).toThrow(
      'Synthetic Proxy trap',
    );
    expect(trap).toHaveBeenCalledTimes(1);
  });
  it.each([
    ['body', 'constructor'],
    ['body', '__proto__'],
    ['body', 'prototype'],
    ['origin', 'constructor'],
    ['origin', '__proto__'],
    ['origin', 'prototype'],
  ] as const)(
    'records actual pre-validation stripping of %s.%s',
    async (level, field) => {
      // Computed keys + JSON parsing produce ordinary own JSON data properties,
      // not the object-literal __proto__ setter or an arbitrary Proxy/getter.
      const value = { syntheticPollutionMarker: 'must not propagate' };
      const raw = JSON.parse(
        JSON.stringify(
          level === 'body'
            ? { ...body(), [field]: value }
            : {
                ...body(),
                origins: [{ ...body().origins[0], [field]: value }],
              },
        ),
      ) as ReturnType<typeof body>;
      const target = level === 'body' ? raw : raw.origins[0];
      expect(Object.hasOwn(target, field)).toBe(true);
      const dto = await validate(raw);
      const transformed = level === 'body' ? dto : dto.origins[0];
      expect(Object.hasOwn(transformed, field)).toBe(false);
      // Current Nest stripProtoKeys removes these object-valued keys from the raw
      // parsed body before class transformation/whitelist validation as well.
      expect(Object.hasOwn(target, field)).toBe(false);
      const mapped = toCreateKnowledgeCommand(villageId, dto);
      expect(Object.keys(mapped).sort()).toEqual([
        'origins',
        'reason',
        'statement',
        'villageId',
      ]);
      expect(Object.keys(mapped.origins[0]).sort()).toEqual([
        'locator',
        'sourceId',
        'usageContext',
      ]);
      expect(Object.getPrototypeOf(dto)).toBe(CreateKnowledgeRequest.prototype);
      expect(Object.getPrototypeOf(dto.origins[0])).toBe(
        KnowledgeOriginRequest.prototype,
      );
      expect(Object.getPrototypeOf({})).not.toHaveProperty(
        'syntheticPollutionMarker',
      );
      // Calling the mapper directly, before pipe stripping, rejects own extras.
      expect(() =>
        toCreateKnowledgeCommand(
          villageId,
          level === 'body'
            ? { ...body(), [field]: value }
            : {
                ...body(),
                origins: [{ ...body().origins[0], [field]: value }],
              },
        ),
      ).toThrow('unsupported fields');
    },
  );
  it('performs no lookup, authorization, admission or transaction and cannot issue an admitted receipt', async () => {
    const spies = [
      jest.spyOn(DataSource.prototype, 'query'),
      jest.spyOn(PolicyDecision.prototype, 'evaluate'),
      jest.spyOn(IdentityUnitOfWork.prototype, 'run'),
      jest.spyOn(KnowledgeAdmission.prototype, 'create'),
    ];
    try {
      const command = toCreateKnowledgeCommand(
        villageId,
        await validate(body()),
      );
      expect(command).not.toHaveProperty('status');
      expect(command).not.toHaveProperty('public');
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
  });
});
