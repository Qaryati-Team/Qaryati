import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Header,
  HttpException,
  NotFoundException,
  Param,
  Patch,
  Req,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Request } from 'express';
import { authenticatedRequest } from '../../../identity/interface/authentication.guard';
import {
  UpdateVillageError,
  UpdateVillageFailure,
  UpdateVillageHandler,
} from '../../application/update-village';
import {
  toAffiliation,
  toIdentityContext,
  toName,
  toProximity,
} from './create-village.mapping';
import { UpdateVillageRequest } from './update-village.request';

const failures: Record<UpdateVillageFailure, () => HttpException> = {
  'invalid-request': () => new BadRequestException(),
  'invalid-village': () => new UnprocessableEntityException(),
  'not-authorized': () => new ForbiddenException(),
  'not-found': () => new NotFoundException(),
  'revision-conflict': () => new ConflictException(),
  unavailable: () => new ServiceUnavailableException(),
};

@Controller('villages')
export class VillageUpdateController {
  constructor(private readonly updateVillage: UpdateVillageHandler) {}

  @Patch(':villageId')
  @Header('Cache-Control', 'no-store')
  async update(
    @Param('villageId') villageId: string,
    @Body() body: UpdateVillageRequest,
    @Req() request: Request,
  ): Promise<{ villageId: string; revision: number }> {
    const { context } = authenticatedRequest(request);
    const {
      expectedRevision,
      changeReason,
      names,
      identityContext,
      geography,
    } = body;
    try {
      const receipt = await this.updateVillage.execute(
        {
          villageId,
          expectedRevision,
          changeReason,
          names: names?.map(toName),
          identityContext:
            identityContext && toIdentityContext(identityContext),
          geography: geography && {
            administrativeAffiliation:
              geography.administrativeAffiliation &&
              toAffiliation(geography.administrativeAffiliation),
            proximity: geography.proximity && toProximity(geography.proximity),
          },
        },
        context,
      );
      return { villageId: receipt.villageId.value, revision: receipt.revision };
    } catch (error) {
      if (error instanceof UpdateVillageError) throw failures[error.outcome]();
      throw error;
    }
  }
}
