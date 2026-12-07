#!/bin/sh
set -eu

psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<'SQL'
\getenv app_password REAL_DATA_DB_PASSWORD
CREATE ROLE qaryati_real_data_02 LOGIN PASSWORD :'app_password';
ALTER DATABASE qaryati_real_data_02 OWNER TO qaryati_real_data_02;
REVOKE CONNECT ON DATABASE qaryati_real_data_02 FROM PUBLIC;
COMMENT ON DATABASE qaryati_real_data_02 IS 'PR #188 / d2ddf52c7def562901b8b44d01cee4161dd69099';
SQL
