import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsObject,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAX_VILLAGE_REVISION } from '../../application/update-village';
import {
  AdministrativeAffiliationRequest,
  GeographicProximityRequest,
  IdentityContextRequest,
  VillageNameRequest,
  WhenPresent,
} from './create-village.request';

class UpdateVillageGeographyRequest {
  @WhenPresent()
  @IsObject()
  @ValidateNested()
  @Type(() => AdministrativeAffiliationRequest)
  administrativeAffiliation?: AdministrativeAffiliationRequest;

  @WhenPresent()
  @IsObject()
  @ValidateNested()
  @Type(() => GeographicProximityRequest)
  proximity?: GeographicProximityRequest;
}

export class UpdateVillageRequest {
  @IsInt()
  @Min(1)
  @Max(MAX_VILLAGE_REVISION)
  expectedRevision!: number;

  @IsString()
  changeReason!: string;

  @WhenPresent()
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => VillageNameRequest)
  names?: VillageNameRequest[];

  @WhenPresent()
  @IsObject()
  @ValidateNested()
  @Type(() => IdentityContextRequest)
  identityContext?: IdentityContextRequest;

  @WhenPresent()
  @IsObject()
  @ValidateNested()
  @Type(() => UpdateVillageGeographyRequest)
  geography?: UpdateVillageGeographyRequest;
}
