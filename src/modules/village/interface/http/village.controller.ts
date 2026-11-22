import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Header,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  Req,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Request } from 'express';
import { authenticatedRequest } from '../../../identity/interface/authentication.guard';
import {
  CreateVillageApplicationError,
  CreateVillageFailure,
  CreateVillageHandler,
} from '../../application';
import { toCreateVillageCommand } from './create-village.mapping';
import { CreateVillageRequest } from './create-village.request';

/** Minimal protected creation receipt; no entity, actor or audit detail. */
export interface VillageCreationReceipt {
  readonly villageId: string;
}

const FAILURE_RESPONSES: Readonly<
  Record<CreateVillageFailure, () => HttpException>
> = {
  'not-authorized': () => new ForbiddenException(),
  'invalid-village': () => new UnprocessableEntityException(),
  'village-id-conflict': () => new ConflictException(),
  unavailable: () => new ServiceUnavailableException(),
};

/**
 * Thin HTTP adapter for UC-004. Authentication comes from the global
 * AuthenticationGuard; authorization, admission, persistence and the atomic
 * VillageCreated audit all remain inside CreateVillageHandler.
 */
@Controller('villages')
export class VillageController {
  constructor(private readonly createVillage: CreateVillageHandler) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Header('Cache-Control', 'no-store')
  async create(
    @Body() body: CreateVillageRequest,
    @Req() request: Request,
  ): Promise<VillageCreationReceipt> {
    const { context } = authenticatedRequest(request);
    try {
      const receipt = await this.createVillage.execute(
        toCreateVillageCommand(body),
        context,
      );
      return { villageId: receipt.villageId.value };
    } catch (error) {
      if (error instanceof CreateVillageApplicationError) {
        throw (
          FAILURE_RESPONSES[error.outcome] ?? FAILURE_RESPONSES.unavailable
        )();
      }
      throw error;
    }
  }
}
