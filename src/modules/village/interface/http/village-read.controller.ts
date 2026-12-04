import {
  BadRequestException,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { IsString } from 'class-validator';
import { parseVillageListQuery, villagePageCursor } from './village-list-query';
import { PublicRoute } from '../../../../common/http-access';
import {
  GetVillageDetailsHandler,
  ListVillagesHandler,
  VillageReadError,
  VillageReadView,
} from '../../application/village-read';

type VillageReadQuery = Readonly<Record<string, unknown>>;

class VillageDetailParams {
  @IsString()
  villageId!: string;
}

interface VillageReadResponse {
  readonly id: string;
  readonly displayName: string;
}

interface VillageListResponse {
  readonly items: readonly VillageReadResponse[];
  readonly page: {
    readonly nextCursor: string | null;
    readonly hasMore: boolean;
  };
}

@Controller('villages')
export class VillageReadController {
  constructor(
    private readonly listVillages: ListVillagesHandler,
    private readonly getVillageDetails: GetVillageDetailsHandler,
  ) {}

  @Get()
  @PublicRoute()
  @Header('Cache-Control', 'no-store')
  async list(@Query() query: VillageReadQuery): Promise<VillageListResponse> {
    const controls = parseVillageListQuery(query);
    try {
      const items = await this.listVillages.execute(controls);
      const hasMore = items.length > controls.limit;
      return {
        items: items.slice(0, controls.limit).map(toResponse),
        page: {
          nextCursor: hasMore ? villagePageCursor(controls) : null,
          hasMore,
        },
      };
    } catch (error) {
      throw toHttpError(error);
    }
  }

  @Get(':villageId')
  @PublicRoute()
  @Header('Cache-Control', 'no-store')
  async get(
    @Param() params: VillageDetailParams,
    @Query() query: VillageReadQuery,
  ): Promise<VillageReadResponse> {
    rejectQueryControls(query);
    try {
      const village = await this.getVillageDetails.execute(params.villageId);
      if (!village) throw new NotFoundException();
      return toResponse(village);
    } catch (error) {
      throw toHttpError(error);
    }
  }
}

function rejectQueryControls(query: VillageReadQuery): void {
  if (Object.keys(query).length > 0) throw new BadRequestException();
}

function toResponse(village: VillageReadView): VillageReadResponse {
  return { id: village.id.value, displayName: village.displayName };
}

function toHttpError(error: unknown): unknown {
  if (!(error instanceof VillageReadError)) return error;
  return error.outcome === 'invalid-id'
    ? new BadRequestException()
    : new ServiceUnavailableException();
}
