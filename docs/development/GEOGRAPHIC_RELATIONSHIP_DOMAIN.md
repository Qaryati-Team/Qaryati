# GeographicRelationship Domain Core

## Status and scope

This document records the bounded Member 2 implementation decision for the
DC-004 GeographicRelationship domain primitive. It is a domain-only slice for
Issue #27. It does not change the adopted D01-D16 policies or claim that the
remaining Village/Geography application, persistence, API or integration work
is complete.

## Domain basis

DC-004 describes a geographic association distinct from the place itself.
DR-004 gives each relationship one originating Village context, while DR-005
associates the relationship with a referenced PlaceReference. The model requires
the relationship meaning and target context, with descriptive evidence where
available. It does not require distance, direction, symmetry, coordinates,
coordinate reference systems or precision.

## Member 2 implementation decision

The immutable GeographicRelationship object contains:

- originVillageId: a factory-created opaque VillageId identifying the Village
  from which the relationship is described;
- targetPlace: a factory-created immutable PlaceReference snapshot;
- meaning: required nonblank descriptive text, preserved exactly; and
- description: optional nonblank descriptive context, preserved exactly.

The object deliberately has no standalone generated ID. No stable relationship
identifier or independent lifecycle has been selected by the domain baseline.

The target is a PlaceReference, not necessarily a managed Qaryati Village.
The meaning is free text because no controlled relationship vocabulary has
been adopted. The optional description is descriptive context, not a citation,
verification result, source-rights decision or publication approval.

## Explicit non-decisions

This slice does not:

- add distance, direction, coordinates, measurement units or CRS;
- infer an inverse or symmetric relationship;
- reject self-reference or duplicate-looking relationships;
- resolve or merge place identities by designation;
- change AdministrativeAffiliation or GeographicProximity semantics;
- add a relationship collection to VillageGeography;
- add persistence, migrations, REST DTOs/endpoints, authorization, audit or UI;
- import real place data or enable public disclosure.

Self-reference, duplicate and inverse-link rules remain open under OQ-009.
The relationship's originating Village is explicit in this primitive; later
aggregate integration must preserve the same village context without creating
cross-capability dependencies or duplicating Village identity.

## Validation evidence

The focused synthetic domain tests cover supplied identity/target authenticity,
nonblank text, exact value preservation, optional description, immutable
factory-created instances and the deliberate absence of unselected geographic
measurements or inverse-link behavior.

This domain primitive is not yet integrated into VillageGeography or the
TypeORM/PostgreSQL adapter. Those are separate follow-up slices requiring
their own focused tests and reviewed technical decisions.
