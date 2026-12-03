import {
  ArgumentsHost,
  BadRequestException,
  Body,
  Catch,
  ConflictException,
  Controller,
  Header,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  ServiceUnavailableException,
  UseFilters,
} from '@nestjs/common';
import type { Request } from 'express';
import { HttpExceptionFilter } from '../../../../common/http-exception.filter';
import { authenticatedRequest } from '../../../identity/interface/authentication.guard';
import type { AttachKnowledgeCitationHandler } from '../../application/attach-knowledge-citation';
import { AttachKnowledgeCitationRequest } from './knowledge-citation.request';
import { toAttachKnowledgeCitation } from './knowledge-citation.mapping';

export const KNOWLEDGE_CITATION_APPLICATION = Symbol(
  'Knowledge citation application',
);
@Catch()
class CitationExceptionFilter extends HttpExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<{ setHeader(name: string, value: string): void }>()
      .setHeader('Cache-Control', 'no-store');
    super.catch(error, host);
  }
}
/** Unregistered protected adapter, with trusted server-side composition only. */
@Controller('villages/:villageId/knowledge-claims/:claimId/citations')
@UseFilters(CitationExceptionFilter)
export class KnowledgeCitationController {
  constructor(
    @Inject(KNOWLEDGE_CITATION_APPLICATION)
    private readonly application: Pick<
      AttachKnowledgeCitationHandler,
      'execute'
    >,
  ) {}
  @Post()
  @HttpCode(201)
  @Header('Cache-Control', 'no-store')
  async attach(
    @Param('villageId') village: string,
    @Param('claimId') claim: string,
    @Body() body: AttachKnowledgeCitationRequest,
    @Req() request: Request,
  ) {
    const { context } = authenticatedRequest(request);
    let command;
    try {
      command = toAttachKnowledgeCitation(village, claim, body);
    } catch {
      throw new BadRequestException();
    }
    let result;
    try {
      result = await this.application.execute(command, context);
    } catch {
      throw new ServiceUnavailableException();
    }
    if (result.status === 'appended') {
      if (
        typeof result.eventId !== 'string' ||
        !result.eventId.trim() ||
        !Number.isSafeInteger(result.subjectRevision) ||
        result.subjectRevision !== command.expectedRevision ||
        !Number.isSafeInteger(result.evidenceVersion) ||
        result.evidenceVersion !== command.expectedEvidenceVersion + 1
      )
        throw new ServiceUnavailableException();
      return {
        eventId: result.eventId,
        subjectRevision: result.subjectRevision,
        evidenceVersion: result.evidenceVersion,
      };
    }
    switch (result.status) {
      case 'invalid-intent':
        throw new BadRequestException();
      case 'denied':
        throw new NotFoundException();
      case 'conflict':
        throw new ConflictException();
      default:
        throw new ServiceUnavailableException();
    }
  }
}
