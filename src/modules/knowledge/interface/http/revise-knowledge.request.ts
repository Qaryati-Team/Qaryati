import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsObject,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { KnowledgeOriginRequest } from './create-knowledge.request';
/** Proposed protected request; no actor, revision allocation or evidence authority. */
export class ReviseKnowledgeRequest {
  @IsInt() @Min(1) @Max(Number.MAX_SAFE_INTEGER) expectedRevision!: number;
  @IsString() statement!: string;
  @IsArray()
  @ArrayNotEmpty()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => KnowledgeOriginRequest)
  citations!: KnowledgeOriginRequest[];
  @IsString() changeReason!: string;
}
