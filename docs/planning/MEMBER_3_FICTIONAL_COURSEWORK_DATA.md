# Member 3 fictional coursework input

`createMember3FictionalDataset()` produces deterministic fictional domain values
for three villages, population observations, sources and attributed Knowledge
revisions. The two 2010 observations are competing accounts, and one known-period
observation has an unknown source. The overview retains two distinct revision
citations. No real locality, source or population value is represented.

This is an unregistered input fixture, not a seed command, database migration,
admission decision, rights decision or public projection. The shared demo must
coordinate trusted admission, D16 adequacy, source-use, IAM and typed Audit and
persist through the existing owning transactions. Domain construction does not
approve those decisions or activate the data. Do not import it into normal
runtime or claim that it is already available through an endpoint.

## Explicit demo composition

`Member3KnowledgeDemoModule.register()` is an explicit trusted-server opt-in;
it is not imported by `AppModule`. It wires the existing creation, read,
revision and Citation adapters, relying on the importing application's existing
global authentication guard. Registration fails when
required participants are absent or the creation/revision owner, authentication
or policy objects differ. TypeScript interfaces and dependency presence do not
prove that a supplied implementation is trusted or transactionally correct.

Ahmed's shared host must supply the reviewed DataSource, existing schema and
Village eligibility, ensure that the DataSource and unit of work share the
same database, install the standard version prefix and validation pipe, and
explicitly choose this demo module. Alaa must supply the existing authenticated
identity and scoped policy composition and reviewed synthetic sessions; a
decision-bound disclosure provider, D16 evaluator and Source-use provider are
also required. Creation requires transaction-bound Knowledge and Citation Audit
participants; revision and Citation use the existing typed Audit adapters.
Those providers and their physical participation must be tested in the shared
demo. No grants, rights, default approval, migrations or sessions are created by
this module.

At baseline `d02d18a4f315b17d8bc6090f1090d45bede8e7b8`, the existing
`demo/main.ts` explicitly gates the isolated coursework database, configures the
application and imports `IdentityModule` through `AppModule`. That module already
installs `AuthenticationGuard` globally and exports `AuthenticationService`,
`PolicyDecision` and `IdentityUnitOfWork`. `demo/provision.ts` supplies local-only
synthetic sessions and Village-specific grants; it does not provide Knowledge W,
Source Attribution W, D16, Knowledge read eligibility or Source-use decisions.
`demo/visibility.ts` classifies only specified Village fields; it does not grant
Knowledge disclosure. No Knowledge controller, fixture ingestion or Knowledge
schema activation is wired by the current demo host. Its existing Village IDs
(`final01-demo-*`) differ from this fixture's `fictional:village/*` IDs; Ahmed
must choose a shared, consistent Village identity mapping and arrange the
required owning-module persistence before Knowledge fixture admission. Do not
infer Knowledge authority or Source rights from the existing Village grants.

`member3KnowledgeDemoInputs()` maps fictional Knowledge rows to existing command
inputs. Creation allocates a claim ID in the real application: the shared host
must retain its committed receipt and pass that actual identity to
`member3RevisionInput()` for the later revision. Fixture claim identifiers are
planning keys and are never substituted for a committed receipt. The input plan
does not seed Sources or Villages or claim a successful write; these prerequisites
must be supplied through their owning trusted integrations before consumption.
The helper accepts a supplied claim identity; it cannot independently prove that
identity came from a committed receipt. The trusted caller owns that mapping.
