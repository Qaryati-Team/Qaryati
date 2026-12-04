import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { configureApp } from '../src/config/configure-app';
import { AuthenticationGuard } from '../src/modules/identity/interface/authentication.guard';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import type { Member3KnowledgeDemoOptions } from '../src/demo/member3-knowledge-demo.module';
import { Member3KnowledgeDemoModule } from '../src/demo/member3-knowledge-demo.module';
import {
  member3KnowledgeDemoInputs,
  member3RevisionInput,
} from '../src/demo/member3-knowledge-demo-inputs';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';

describe('Member 3 explicitly opted-in composition', () => {
  it('fails closed when dependencies are absent or owners differ', () => {
    expect(() =>
      Member3KnowledgeDemoModule.register({} as Member3KnowledgeDemoOptions),
    ).toThrow('dependencies unavailable');
    const common = {
      work: {},
      authentication: {},
      policy: {},
      admission: {},
      sourceUse: {},
      eventIds: {},
      currentAuthority: {},
      transition: {},
      lifecycle: {},
      claimIds: {},
      knowledgeAudit: {},
      citationAudit: {},
      villageEligibility: {},
    };
    const options = {
      source: {},
      readAuthority: { resolve() {}, recheck() {} },
      creation: common,
      revision: { ...common, work: {} },
    } as unknown as Member3KnowledgeDemoOptions;
    expect(() => Member3KnowledgeDemoModule.register(options)).toThrow(
      'dependencies unavailable',
    );
  });
  it('registers existing controllers without a duplicate global authentication guard', () => {
    const common = {
      work: {},
      authentication: {},
      policy: {},
      admission: {},
      sourceUse: {},
      eventIds: {},
      currentAuthority: {},
      transition: {},
      lifecycle: {},
      claimIds: {},
      knowledgeAudit: {},
      citationAudit: {},
      villageEligibility: {},
    };
    const options = {
      source: {},
      readAuthority: { resolve() {}, recheck() {} },
      creation: common,
      revision: common,
    } as unknown as Member3KnowledgeDemoOptions;
    const module = Member3KnowledgeDemoModule.register(options);
    expect(module.controllers).toHaveLength(4);
    expect(module.providers).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ provide: APP_GUARD })]),
    );
  });
  it('the assembled Nest module denies anonymous access to all Knowledge routes', async () => {
    const common = {
      work: {},
      authentication: {},
      policy: {},
      admission: {},
      sourceUse: {},
      eventIds: {},
      currentAuthority: {},
      transition: {},
      lifecycle: {},
      claimIds: {},
      knowledgeAudit: {},
      citationAudit: {},
      villageEligibility: {},
    };
    const options = {
      source: {},
      readAuthority: { resolve() {}, recheck() {} },
      creation: common,
      revision: common,
    } as unknown as Member3KnowledgeDemoOptions;
    const module = await Test.createTestingModule({
      imports: [Member3KnowledgeDemoModule.register(options)],
      providers: [
        { provide: AuthenticationService, useValue: common.authentication },
        { provide: APP_GUARD, useClass: AuthenticationGuard },
      ],
    }).compile();
    const app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
    try {
      const root = '/api/v1/villages/fictional:village/knowledge-claims';
      await request(app.getHttpServer()).get(root).expect(401);
      await request(app.getHttpServer())
        .get(root + '/claim')
        .expect(401);
      await request(app.getHttpServer()).post(root).send({}).expect(401);
      await request(app.getHttpServer())
        .post(root + '/claim/revisions')
        .send({})
        .expect(401);
      await request(app.getHttpServer())
        .post(root + '/claim/citations')
        .send({})
        .expect(401);
    } finally {
      await app.close();
    }
  });
  it('maps fixture revisions only through a separately supplied committed claim identity', () => {
    const rows = member3KnowledgeDemoInputs().filter(
      (r) => r.fixtureClaimId === 'fictional:knowledge/overview',
    );
    expect(rows.map((r) => r.fixtureRevision)).toEqual([1, 2]);
    expect(rows[0].create.origins[0].sourceId.value).toBe('fictional:source/1');
    const claim = KnowledgeClaimId.from('actual:committed-claim');
    const revision = member3RevisionInput(rows[1], claim, 1);
    expect(revision.claimId).toBe(claim);
    expect(revision.expectedRevision).toBe(1);
    expect(revision.origins[0].sourceId.value).toBe('fictional:source/1');
    expect(() => member3RevisionInput(rows[1], claim, 2)).toThrow();
  });
});
