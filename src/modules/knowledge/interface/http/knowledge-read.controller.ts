import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Header,
  NotFoundException,
  Param,
  Query,
  Req,
  ServiceUnavailableException,
  ArgumentsHost,
  Catch,
  UseFilters,
} from '@nestjs/common';
import type { Request } from 'express';
import { authenticatedRequest } from '../../../identity/interface/authentication.guard';
import { VillageId } from '../../../village/domain';
import { KnowledgeClaimId } from '../../domain';
import {
  KnowledgeReadApi,
  KnowledgeReadApiError,
} from '../../application/knowledge-read-api';
import type { KnowledgeReadSummary } from '../../application/knowledge-read.ports';
import { HttpExceptionFilter } from '../../../../common/http-exception.filter';

@Catch()
class KnowledgeReadExceptionFilter extends HttpExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    host
      .switchToHttp()
      .getResponse<{ setHeader(name: string, value: string): void }>()
      .setHeader('Cache-Control', 'no-store');
    super.catch(error, host);
  }
}

/** Unregistered protected routes; require the existing AuthenticationGuard and
 * trusted disclosure provider. No public eligibility or runtime activation. */
@Controller('villages/:villageId/knowledge-claims')
@UseFilters(KnowledgeReadExceptionFilter)
export class KnowledgeReadController {
  constructor(private readonly reads: KnowledgeReadApi) {}
  @Get()
  @Header('Cache-Control', 'no-store')
  async list(
    @Param('villageId') village: string,
    @Query() query: Record<string, unknown>,
    @Req() request: Request,
  ) {
    const { context } = authenticatedRequest(request);
    try {
      if (
        Object.keys(query).some(
          (k) => !['limit', 'cursor', 'claimId'].includes(k),
        )
      )
        throw new KnowledgeReadApiError('invalid');
      if (
        query.limit !== undefined &&
        (typeof query.limit !== 'string' || !/^[1-9][0-9]*$/.test(query.limit))
      )
        throw new KnowledgeReadApiError('invalid');
      const limit = query.limit === undefined ? 20 : Number(query.limit);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
        throw new KnowledgeReadApiError('invalid');
      const result = await this.reads.list(
        villageId(village),
        {
          limit,
          ...(query.cursor === undefined ? {} : { after: id(query.cursor) }),
          ...(query.claimId === undefined
            ? {}
            : { claimId: id(query.claimId) }),
        },
        context,
      );
      return {
        items: result.items.map(project),
        page: {
          nextCursor: result.nextCursor,
          hasMore: result.nextCursor !== null,
        },
      };
    } catch (error) {
      throw mapped(error);
    }
  }
  @Get(':claimId')
  @Header('Cache-Control', 'no-store')
  async detail(
    @Param('villageId') village: string,
    @Param('claimId') claim: string,
    @Query() query: Record<string, unknown>,
    @Req() request: Request,
  ) {
    const { context } = authenticatedRequest(request);
    try {
      if (Object.keys(query).length) throw new KnowledgeReadApiError('invalid');
      const result = await this.reads.detail(
        villageId(village),
        id(claim),
        context,
      );
      if (!result) throw new NotFoundException();
      return project(result);
    } catch (error) {
      throw mapped(error);
    }
  }
}
function villageId(value: string) {
  try {
    if (value.includes('\0')) throw new Error();
    return VillageId.from(value);
  } catch {
    throw new KnowledgeReadApiError('invalid');
  }
}
function id(value: unknown) {
  try {
    if (typeof value !== 'string' || value.includes('\0')) throw new Error();
    return KnowledgeClaimId.from(value);
  } catch {
    throw new KnowledgeReadApiError('invalid');
  }
}
function project(value: KnowledgeReadSummary) {
  return {
    claimId: value.claimId.value,
    meaningRevision: value.meaningRevision,
    ...(value.statement ? { statement: value.statement.text } : {}),
    ...(value.attribution ? value.attribution : {}),
  };
}
function mapped(error: unknown) {
  if (error instanceof NotFoundException) return error;
  if (error instanceof KnowledgeReadApiError) {
    if (error.outcome === 'invalid') return new BadRequestException();
    if (error.outcome === 'denied') return new ForbiddenException();
  }
  return new ServiceUnavailableException();
}
