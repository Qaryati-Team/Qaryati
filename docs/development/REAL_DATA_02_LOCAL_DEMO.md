# Run REAL-DATA-02 locally

The optional coursework stack serves five approved Palestinian localities from
a dedicated PostgreSQL database. It runs alongside the synthetic coursework
demo. The default address is `http://127.0.0.1:3188/api/v1`. The source and
field inventory is fixed by [the Project Owner's approval in PR #188](../planning/REAL_DATA_02_COURSEWORK_AUTHORIZATION.md).

## Start and load

Use Docker Engine and the Docker Compose plugin from the repository root.
Generate fresh local passwords in the shell before starting the stack.

```sh
export REAL_DATA_DB_ADMIN_PASSWORD="$(openssl rand -hex 32)"
export REAL_DATA_DB_PASSWORD="$(openssl rand -hex 32)"

docker compose -f docker-compose.real-data.yml up -d --wait db
docker compose -f docker-compose.real-data.yml run --rm api \
  node -r ts-node/register demo/real-data/main.ts migrate
docker compose -f docker-compose.real-data.yml run --rm api \
  node -r ts-node/register demo/real-data/main.ts load
docker compose -f docker-compose.real-data.yml up -d api
curl --fail http://127.0.0.1:3188/api/v1/villages
```

The first load admits five Villages and their representative points, six
Population observations, 29 mapped Knowledge claims, and one UNESCO heritage
claim. A repeated load reports zero additions after reconciling committed
records, citations and Audit. A conflicting or withdrawn record stops the load.
The grants and write bearer are issued for the fixed loader only. The runtime
exposes the coursework read paths and publishes the API on IPv4 loopback.
PostgreSQL has no published host port. Choose a different local API port by
setting `REAL_DATA_API_PORT` before running Compose.

## Apidog Desktop

Open [Offline Space](https://docs.apidog.com/offline-space-1302680m0) and import
the [Apidog request collection](../architecture/api/apidog-real-data-02.postman_collection.json).
The [OpenAPI file](../architecture/api/openapi-real-data-02.json) describes the
request parameters and responses. Use the desktop client with direct local
requests and a local-only secret variable named `readerToken`. Set `baseUrl` to
the local server URL if you changed the port.

```sh
umask 077
token_file="$(mktemp)"
docker compose -f docker-compose.real-data.yml run --rm -T api \
  node -r ts-node/register demo/real-data/main.ts reader-token > "$token_file"
```

Copy the token privately from that file into `readerToken`. The session lasts
at most 30 minutes. Issuing another reader token revokes the previous one.

- Send **List five villages**, then the Arabic and English search requests.
- Send **Burin details** for coordinates, nearby places, and citation display.
- Send **Awarta census and projection** to compare its adjusted 2017 census
  total of 7,054 and its mid-year 2021 projection of 7,550.
- Send **Sebastia context** and **Sebastia World Heritage** to compare mapped
  features and the separately licensed UNESCO inscription.

You can also check the same requests and all five villages from the shell.

```sh
node demo/real-data/smoke.mjs "$token_file" "${REAL_DATA_API_PORT:-3188}"
```

## Finish the demonstration

```sh
docker compose -f docker-compose.real-data.yml run --rm api \
  node -r ts-node/register demo/real-data/main.ts revoke
rm -f "$token_file"
docker compose -f docker-compose.real-data.yml down --volumes
unset REAL_DATA_DB_ADMIN_PASSWORD REAL_DATA_DB_PASSWORD
```

Remove the secret from Apidog when finished. The Compose teardown deletes
the disposable demo database and its protected local Audit history.

## Reuse and interpretation

Keep per-record attributions. The selected Wikidata statements use CC0 1.0.
GeoNames and the PCBS/Data Palestine projection release use CC BY 4.0.
The separately identified OpenStreetMap extract uses ODbL 1.0. Mapped
facilities indicate what was recorded in the pinned revision. UNESCO
heritage facts and their adapted wording use CC BY-SA 4.0. The 79 ha figure
describes the archaeological property. Nine adjusted PCBS census totals,
unsupported elevations and land areas, and uncertain naming origins remain
outside the executable dataset. The approval document gives the exact
disposition for each source and field.
