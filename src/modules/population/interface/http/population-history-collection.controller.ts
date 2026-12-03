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
import { PublicRoute } from '../../../../common/http-access';
import { ListEligiblePopulationHistoryHandler } from '../../application/query/list-eligible-population-history.handler';

@Controller('villages/:villageId/population-observations')
export class PopulationHistoryCollectionController {
  constructor(private readonly history: ListEligiblePopulationHistoryHandler) {}

  @Get()
  // Fixture-only bypass: this controller is not registered in AppModule.
  // Remove it before any authenticated runtime composition.
  @PublicRoute()
  @Header('Cache-Control', 'no-store')
  async list(
    @Param('villageId') villageId: string,
    @Query() query: Record<string, unknown>,
  ) {
    if (Object.keys(query).length > 0) throw new BadRequestException();

    const result = await this.history.execute(villageId);
    switch (result.status) {
      case 'invalid-village-id':
        throw new BadRequestException();
      case 'village-not-found':
        throw new NotFoundException();
      case 'unavailable':
        throw new ServiceUnavailableException();
      case 'found':
        return {
          items: result.items.map(
            ({
              populationCount,
              populationValueKind,
              referencePeriod,
              referencePeriodQualifier,
            }) => ({
              populationCount,
              ...(populationValueKind === undefined
                ? {}
                : { populationValueKind }),
              referencePeriod: referencePeriod.isKnown
                ? {
                    state: referencePeriod.state,
                    value: referencePeriod.value,
                    precision: referencePeriod.precision,
                    ...(referencePeriodQualifier === undefined
                      ? {}
                      : { qualifier: referencePeriodQualifier }),
                  }
                : { state: referencePeriod.state },
            }),
          ),
        };
    }
  }
}
