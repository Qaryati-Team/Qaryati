#!/bin/sh
set -eu

psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<'SQL'
\getenv app_password DEMO_DB_PASSWORD
CREATE ROLE qaryati_final01_demo LOGIN PASSWORD :'app_password';
ALTER DATABASE qaryati_final01_demo OWNER TO qaryati_final01_demo;
REVOKE CONNECT ON DATABASE qaryati_final01_demo FROM PUBLIC;
SQL
