import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsObject,
  IsString,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/** PROPOSED protected write input only. Existing Source reference, never inline
 * registration, a rights decision or a public Source projection. */
export class KnowledgeOriginRequest {
  @IsString()
  sourceId!: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString()
  locator?: string;

  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString()
  usageContext?: string;
}

/** PROPOSED / UNREGISTERED request contract for the existing important-creation
 * command. No route, taxonomy, actor or approval fields. Village identity comes
 * separately from the intended path, never from the request body.
 * A nonempty origins array reflects the existing bounded handler's required
 * initial evidence, NOT a D16 adequacy test or a universal historical policy. */
export class CreateKnowledgeRequest {
  @IsString()
  statement!: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => KnowledgeOriginRequest)
  origins!: KnowledgeOriginRequest[];

  @IsString()
  reason!: string;
}
