import type { ConfigService } from '@nestjs/config';
import { databaseOptions } from '../src/database/database-options';
import { KnowledgeD11Audit1795830000000 } from '../src/modules/audit/infrastructure/knowledge-d11-audit.migration';
import { KnowledgeRetirementD11Audit1795930000000 } from '../src/modules/audit/infrastructure/knowledge-retirement-d11-audit.migration';
import { VerificationD11Audit1795840000000 } from '../src/modules/audit/infrastructure/verification-d11-audit.migration';
import { KnowledgeCurrentMeaningEntity } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.entity';
import { KnowledgeCurrentMeaning1795700000000 } from '../src/modules/knowledge/infrastructure/persistence/current-meaning.migration';
import { KNOWLEDGE_ENTITIES } from '../src/modules/knowledge/infrastructure/persistence/knowledge.entities';
import { KnowledgeStorage1795160000000 } from '../src/modules/knowledge/infrastructure/persistence/knowledge.migration';
import { PopulationInitialRevision1800000000000 } from '../src/modules/population/infrastructure/persistence';
import { KnowledgeRetirementEntity } from '../src/modules/retirement/infrastructure/persistence/retirement.entity';
import { KnowledgeRetirement1795530000000 } from '../src/modules/retirement/infrastructure/persistence/retirement.migration';
import { CITATION_ENTITIES } from '../src/modules/sources/infrastructure/persistence/citation-evidence.entities';
import { CitationEvidence1795340000000 } from '../src/modules/sources/infrastructure/persistence/citation-evidence.migration';
import { ProtectedSources1795110000000 } from '../src/modules/sources/infrastructure/persistence/protected-source.migration';
import { ProtectedSourceEntity } from '../src/modules/sources/infrastructure/persistence/source.entity';
import { VerificationAssessmentEntity } from '../src/modules/verification/infrastructure/persistence/verification-assessment.entity';
import { VerificationAssessment1795520000000 } from '../src/modules/verification/infrastructure/persistence/verification-assessment.migration';
import { CourseworkVillageLocation1800040000000 } from './village-location';

export function courseworkDatabaseOptions(config: ConfigService) {
  const base = databaseOptions(config);
  return {
    ...base,
    entities: [
      ...Object.values(base.entities ?? {}),
      ProtectedSourceEntity,
      ...KNOWLEDGE_ENTITIES,
      ...CITATION_ENTITIES,
      KnowledgeCurrentMeaningEntity,
      VerificationAssessmentEntity,
      KnowledgeRetirementEntity,
    ],
    migrations: [
      ...Object.values(base.migrations ?? {}),
      ProtectedSources1795110000000,
      KnowledgeStorage1795160000000,
      CitationEvidence1795340000000,
      VerificationAssessment1795520000000,
      KnowledgeRetirement1795530000000,
      KnowledgeCurrentMeaning1795700000000,
      KnowledgeD11Audit1795830000000,
      VerificationD11Audit1795840000000,
      KnowledgeRetirementD11Audit1795930000000,
      PopulationInitialRevision1800000000000,
      CourseworkVillageLocation1800040000000,
    ],
  };
}
