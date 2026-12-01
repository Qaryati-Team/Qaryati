import {
  ArgumentsHost,
  BadRequestException,
  Body,
  Catch,
  ConflictException,
  Controller,
  ForbiddenException,
  Header,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  ServiceUnavailableException,
  UnprocessableEntityException,
  UseFilters,
} from '@nestjs/common';
import type { Request } from 'express';
import { HttpExceptionFilter } from '../../../../common/http-exception.filter';
import { authenticatedRequest } from '../../../identity/interface/authentication.guard';
import type { KnowledgeAdmission } from '../../application/knowledge-admission';
import { KnowledgeClaimId } from '../../domain';
import { toCreateKnowledgeCommand } from './create-knowledge.mapping';
import { CreateKnowledgeRequest } from './create-knowledge.request';

/** Trusted server composition token. Supply the merged creation integration;
 * never accept a handler/provider, actor or authority from request data. */
export const KNOWLEDGE_CREATE_APPLICATION = Symbol(
  'Knowledge creation application',
);
@Catch()
class KnowledgeCreateExceptionFilter extends HttpExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<{ setHeader(name: string, value: string): void }>()
      .setHeader('Cache-Control', 'no-store');
    super.catch(error, host);
  }
}

/** PROPOSED protected POST only. Intentionally absent from runtime modules. */
@Controller('villages/:villageId/knowledge-claims')
@UseFilters(KnowledgeCreateExceptionFilter)
export class KnowledgeCreateController {
  constructor(
    @Inject(KNOWLEDGE_CREATE_APPLICATION)
    private readonly application: Pick<KnowledgeAdmission, 'create'>,
  ) {}
  @Post()
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  async create(
    @Param('villageId') villageId: string,
    @Body() body: CreateKnowledgeRequest,
    @Req() request: Request,
  ) {
    const { context } = authenticatedRequest(request);
    let command;
    try {
      // PostgreSQL text cannot represent NUL; no UUID or arbitrary ID format.
      command = toCreateKnowledgeCommand(villageId, body);
      if (
        command.villageId.value.includes('\0') ||
        command.origins.some((origin) => origin.sourceId.value.includes('\0'))
      )
        throw new Error();
    } catch {
      throw new BadRequestException();
    }
    let result;
    try {
      result = await this.application.create(command, context);
    } catch {
      throw new ServiceUnavailableException();
    }
    // The merged handler resolves only after its owning UnitOfWork commits.
    if (result.status === 'admitted') {
      if (
        !KnowledgeClaimId.isFactoryCreated(result.claimId) ||
        result.meaningRevision !== 1
      )
        throw new ServiceUnavailableException();
      return {
        claimId: result.claimId.value,
        meaningRevision: result.meaningRevision,
      };
    }
    switch (result.status) {
      case 'invalid-intent':
        throw new BadRequestException();
      case 'denied':
        throw new ForbiddenException();
      case 'missing':
        throw new NotFoundException();
      case 'conflict':
        throw new ConflictException();
      case 'unsupported':
        throw new UnprocessableEntityException();
      default:
        throw new ServiceUnavailableException();
    }
  }
}
