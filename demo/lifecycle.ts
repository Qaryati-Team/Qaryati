import {
  ArgumentsHost,
  BadRequestException,
  Body,
  Catch,
  ConflictException,
  Controller,
  ForbiddenException,
  Header,
  Inject,
  Module,
  NotFoundException,
  Post,
  Req,
  ServiceUnavailableException,
  UseFilters,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  Equals,
  IsInt,
  IsObject,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import type { Request } from 'express';
import { DataSource } from 'typeorm';
import type { TransactionContext } from '../src/common/application/security-context';
import { HttpExceptionFilter } from '../src/common/http-exception.filter';
import { PostgresKnowledgeRetirementD11Audit } from '../src/modules/audit/infrastructure/postgres-knowledge-retirement-d11-audit';
import { PostgresVerificationD11Audit } from '../src/modules/audit/infrastructure/postgres-verification-d11-audit';
import { AuthenticationService } from '../src/modules/identity/application/authentication';
import { IdentityModule } from '../src/modules/identity/identity.module';
import { IdentityUnitOfWork } from '../src/modules/identity/infrastructure/unit-of-work';
import { authenticatedRequest } from '../src/modules/identity/interface/authentication.guard';
import { KnowledgeClaimId } from '../src/modules/knowledge/domain';
import { TypeOrmKnowledgeCurrentMeaning } from '../src/modules/knowledge/infrastructure/persistence/typeorm-current-meaning';
import { RetireKnowledgeApplication } from '../src/modules/retirement/application';
import { PostgresRetirementStore } from '../src/modules/retirement/infrastructure/persistence';
import { AssessKnowledgeApplication } from '../src/modules/verification/application';
import {
  PostgresVerificationAssessment,
  PostgresVerificationTargetStore,
} from '../src/modules/verification/infrastructure/persistence';
import { VillageId } from '../src/modules/village/domain';
import {
  CourseworkLifecyclePolicy,
  CourseworkVerificationEvidence,
} from './lifecycle-authority';

class KnowledgeTarget {
  @Equals('knowledge_claim')
  kind!: 'knowledge_claim';

  @IsString()
  villageId!: string;

  @IsString()
  targetId!: string;
}

class AssessmentTarget extends KnowledgeTarget {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  revision!: number;
}

class RetirementTarget extends KnowledgeTarget {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  expectedRevision!: number;
}

class AssessmentRequest {
  @IsObject()
  @ValidateNested()
  @Type(() => AssessmentTarget)
  target!: AssessmentTarget;

  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  expectedEvidenceVersion!: number;

  @IsString()
  changeReason!: string;
}

class RetirementRequest {
  @IsObject()
  @ValidateNested()
  @Type(() => RetirementTarget)
  target!: RetirementTarget;

  @IsString()
  changeReason!: string;
}

function targetIds(target: KnowledgeTarget) {
  try {
    if (target.villageId.includes('\0') || target.targetId.includes('\0')) {
      throw new Error('Invalid target identity.');
    }
    return {
      villageId: VillageId.from(target.villageId),
      claimId: KnowledgeClaimId.from(target.targetId),
    };
  } catch {
    throw new BadRequestException();
  }
}

function rejectLifecycleRequest(
  status: 'invalid-intent' | 'denied' | 'missing' | 'conflict' | 'unavailable',
): never {
  switch (status) {
    case 'invalid-intent':
      throw new BadRequestException();
    case 'denied':
      throw new ForbiddenException();
    case 'missing':
      throw new NotFoundException();
    case 'conflict':
      throw new ConflictException();
    default:
      throw new ServiceUnavailableException();
  }
}

@Catch()
class CourseworkLifecycleExceptionFilter extends HttpExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<{ setHeader(name: string, value: string): void }>()
      .setHeader('Cache-Control', 'no-store');
    super.catch(error, host);
  }
}

function courseworkLifecycle(
  source: DataSource,
  authentication: AuthenticationService,
  work: IdentityUnitOfWork,
) {
  const policy = new CourseworkLifecyclePolicy(authentication, source, work);
  const allowsMeaningRead = policy.allowsMeaningRead.bind(policy);
  const meaning = new TypeOrmKnowledgeCurrentMeaning(work, {
    authorize: async (request, tx) => allowsMeaningRead(request, tx),
    recheck: async (request, tx) => allowsMeaningRead(request, tx),
  });
  const participation = {
    async verify(tx: TransactionContext) {
      const manager = work.manager(tx);
      const runner = manager.queryRunner;
      return (
        !!runner?.isTransactionActive &&
        !runner.isReleased &&
        runner.manager === manager
      );
    },
  };
  const retirement = new PostgresRetirementStore(authentication, work, meaning);
  return {
    assessments: new AssessKnowledgeApplication({
      authentication,
      policy,
      work,
      targets: new PostgresVerificationTargetStore(work, meaning),
      evidence: new CourseworkVerificationEvidence(policy, work),
      writer: new PostgresVerificationAssessment(authentication, work, meaning),
      audit: new PostgresVerificationD11Audit(authentication, work),
      participation,
    }),
    retirements: new RetireKnowledgeApplication({
      authentication,
      policy,
      work,
      targets: retirement,
      writer: retirement,
      audit: new PostgresKnowledgeRetirementD11Audit(authentication, work),
      participation,
    }),
  };
}

const COURSEWORK_LIFECYCLE = Symbol('Coursework lifecycle');

@Controller()
@UseFilters(CourseworkLifecycleExceptionFilter)
class CourseworkLifecycleController {
  constructor(
    @Inject(COURSEWORK_LIFECYCLE)
    private readonly lifecycle: ReturnType<typeof courseworkLifecycle>,
  ) {}

  @Post('assessments')
  @Header('Cache-Control', 'no-store')
  async assess(@Body() body: AssessmentRequest, @Req() request: Request) {
    const { context } = authenticatedRequest(request);
    const result = await this.lifecycle.assessments.assess(
      {
        ...targetIds(body.target),
        expectedMeaningRevision: body.target.revision,
        expectedEvidenceVersion: body.expectedEvidenceVersion,
        reason: body.changeReason,
      },
      context,
    );
    if (result.status !== 'assessed') rejectLifecycleRequest(result.status);
    return {
      claimId: result.claimId.value,
      meaningRevision: result.meaningRevision,
      assessedEvidenceVersion: result.assessedEvidenceVersion,
    };
  }

  @Post('retirements')
  @Header('Cache-Control', 'no-store')
  async retire(@Body() body: RetirementRequest, @Req() request: Request) {
    const { context } = authenticatedRequest(request);
    const result = await this.lifecycle.retirements.execute(
      {
        ...targetIds(body.target),
        expectedMeaningRevision: body.target.expectedRevision,
        reason: body.changeReason,
      },
      context,
    );
    if (result.status !== 'retired') rejectLifecycleRequest(result.status);
    return { claimId: result.claimId.value };
  }
}

@Module({
  imports: [IdentityModule],
  controllers: [CourseworkLifecycleController],
  providers: [
    {
      provide: COURSEWORK_LIFECYCLE,
      inject: [DataSource, AuthenticationService, IdentityUnitOfWork],
      useFactory: courseworkLifecycle,
    },
  ],
})
export class CourseworkLifecycleModule {}
