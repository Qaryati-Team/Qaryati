import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Equals, IsString, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { authenticatedRequest } from '../../../identity/interface/authentication.guard';
import {
  LookupVillageCandidatesHandler,
  MAX_PLACE_QUERY_LENGTH,
  type VillageCandidateLookup,
} from '../../application/lookup-village-candidates';

class VillageCandidateLookupRequest {
  @IsString()
  @MaxLength(MAX_PLACE_QUERY_LENGTH)
  query!: string;

  @Equals(true)
  publicPlaceOnly!: boolean;
}

@Controller('villages/candidate-lookup')
export class VillageCandidateLookupController {
  constructor(private readonly lookup: LookupVillageCandidatesHandler) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  async search(
    @Body() body: VillageCandidateLookupRequest,
    @Req() request: Request,
  ): Promise<VillageCandidateLookup> {
    const { principal } = authenticatedRequest(request);
    const result = await this.lookup.execute(body, principal);
    switch (result.status) {
      case 'found':
        return result.lookup;
      case 'invalid-query':
        throw new BadRequestException();
      case 'not-authorized':
        throw new ForbiddenException();
      case 'rate-limited':
        throw new HttpException(
          'Lookup temporarily limited.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      case 'unavailable':
        throw new ServiceUnavailableException();
    }
  }
}
