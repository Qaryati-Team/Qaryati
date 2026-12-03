import { Type } from 'class-transformer';
import {
  IsInt,
  IsObject,
  IsString,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/** Proposed existing Source reference only; inline registration is unsupported. */
export class KnowledgeCitationInput {
  @IsString() sourceRef!: string;
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString()
  locator?: string;
  @ValidateIf((_object: object, value: unknown) => value !== undefined)
  @IsString()
  usageContext?: string;
}
export class AttachKnowledgeCitationRequest {
  @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER) expectedRevision!: number;
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER - 1)
  expectedEvidenceVersion!: number;
  @IsObject()
  @ValidateNested()
  @Type(() => KnowledgeCitationInput)
  citation!: KnowledgeCitationInput;
  @IsString() changeReason!: string;
}
