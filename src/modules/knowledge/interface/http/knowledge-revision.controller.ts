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
import { ReviseKnowledgeRequest } from './revise-knowledge.request';
import { toReviseKnowledgeCommand } from './revise-knowledge.mapping';
export const KNOWLEDGE_REVISION_APPLICATION = Symbol(
  'Knowledge revision application',
);
@Catch()
class RevisionExceptionFilter extends HttpExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<{ setHeader(name: string, value: string): void }>()
      .setHeader('Cache-Control', 'no-store');
    super.catch(error, host);
  }
}
/** Unregistered protected adapter; provider comes from trusted server composition. */
@Controller('villages/:villageId/knowledge-claims/:claimId/revisions')
@UseFilters(RevisionExceptionFilter)
export class KnowledgeRevisionController {
  constructor(
    @Inject(KNOWLEDGE_REVISION_APPLICATION)
    private readonly application: Pick<
      KnowledgeAdmission,
      'reviseMaterialMeaning'
    >,
  ) {}
  @Post()
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  async revise(
    @Param('villageId') village: string,
    @Param('claimId') claim: string,
    @Body() body: ReviseKnowledgeRequest,
    @Req() request: Request,
  ) {
    const { context } = authenticatedRequest(request);
    let command;
    try {
      command = toReviseKnowledgeCommand(village, claim, body);
    } catch {
      throw new BadRequestException();
    }
    let result;
    try {
      result = await this.application.reviseMaterialMeaning(command, context);
    } catch {
      throw new ServiceUnavailableException();
    }
    if (result.status === 'admitted') {
      if (
        !KnowledgeClaimId.isFactoryCreated(result.claimId) ||
        !result.claimId.equals(command.claimId) ||
        result.meaningRevision !== command.expectedRevision + 1 ||
        !Number.isSafeInteger(result.meaningRevision)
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
