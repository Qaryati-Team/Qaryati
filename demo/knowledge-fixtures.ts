import { createMember3FictionalDataset } from '../src/demo/member3-fictional-dataset';
import { member3KnowledgeDemoInputs } from '../src/demo/member3-knowledge-demo-inputs';
import type { CreateKnowledgeCommand } from '../src/modules/knowledge/application/knowledge-admission.ports';
import {
  KnowledgeClaimId,
  KnowledgeStatement,
} from '../src/modules/knowledge/domain';
import { SourceId } from '../src/modules/sources/domain';
import { VillageId } from '../src/modules/village/domain';

export const COURSEWORK_KNOWLEDGE_VILLAGES = [
  'final01-demo-orchard',
  'final01-demo-ridge',
  'final01-demo-editable',
] as const;

export const COURSEWORK_KNOWLEDGE_SOURCES =
  createMember3FictionalDataset().sources;

export interface CourseworkKnowledgeFixture {
  readonly key: string;
  readonly revision: number;
  readonly intent: CreateKnowledgeCommand;
}

export const COURSEWORK_KNOWLEDGE_FIXTURES: readonly CourseworkKnowledgeFixture[] =
  [
    ...member3KnowledgeDemoInputs().map((fixture) => ({
      key: fixture.fixtureClaimId.replace('fictional:knowledge/', ''),
      revision: fixture.fixtureRevision,
      intent: {
        ...fixture.create,
        villageId: VillageId.from(
          COURSEWORK_KNOWLEDGE_VILLAGES[
            Number(fixture.create.villageId.value.split('/').at(-1)) - 1
          ],
        ),
        statement: KnowledgeStatement.from(
          fixture.create.statement.text
            .replace('Willow Hollow', 'Demo Orchard')
            .replace('Amber Ridge', 'Demo Ridge'),
        ),
      },
    })),
    ...[
      [
        'orchard-name',
        0,
        'In the fictional village chronicle, Demo Orchard takes its name from the shared orchard beside the spring.',
      ],
      [
        'ridge-overview',
        1,
        'Fictional Demo Ridge grew around a footpath linking its watchtower and farming terraces.',
      ],
      [
        'workshop-overview',
        2,
        'Fictional Demo Workshop grew from a group of family craft workshops near the community hall.',
      ],
    ].map(([key, village, statement]) => ({
      key: key as string,
      revision: 1,
      intent: {
        villageId: VillageId.from(
          COURSEWORK_KNOWLEDGE_VILLAGES[village as number],
        ),
        statement: KnowledgeStatement.from(statement as string),
        origins: [
          {
            sourceId: SourceId.from('fictional:source/1'),
            locator: 'Fictional settlement descriptions',
          },
        ],
        reason: 'Fictional coursework demonstration',
      },
    })),
  ];

export function fixtureClaimId(key: string): KnowledgeClaimId {
  return KnowledgeClaimId.from('final01-demo-knowledge-' + key);
}

export function newClaimSlots(village: VillageId): readonly KnowledgeClaimId[] {
  return COURSEWORK_KNOWLEDGE_VILLAGES.some((id) => id === village.value)
    ? Array.from({ length: 8 }, (_, index) =>
        KnowledgeClaimId.from(
          village.value + '-coursework-claim-' + (index + 1),
        ),
      )
    : [];
}

export function courseworkClaimIds(village: VillageId): readonly string[] {
  return [
    ...new Set(
      COURSEWORK_KNOWLEDGE_FIXTURES.filter((fixture) =>
        fixture.intent.villageId.equals(village),
      ).map((fixture) => fixtureClaimId(fixture.key).value),
    ),
    ...newClaimSlots(village).map((claim) => claim.value),
  ];
}
