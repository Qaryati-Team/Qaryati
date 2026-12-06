# PERF-01 — local, synthetic-only k6 harness

This harness covers the isolated health smoke and the approved synthetic Village read and write workloads for NFR-016 / CON-009 and [Issue #29](https://github.com/Qaryati-Team/Qaryati/issues/29).

See the [Project Lead decision](https://github.com/Qaryati-Team/Qaryati/issues/29#issuecomment-7286914146) and [Member 4 concurrence](https://github.com/Qaryati-Team/Qaryati/issues/29#issuecomment-7275167124).

See the [business workload baseline](BASELINE.md) for measured results and the optimization review.

## Workloads and safety guards

- **Smoke** sends `GET /api/v1/health`. It verifies that k6 can exercise the running backend and its database readiness check.
- **Read** sends `GET /api/v1/villages` and `GET /api/v1/villages/{id}` sequentially per iteration, without query parameters. Both checks require HTTP 200 and the exact configured synthetic ID and display name in the public projection. The list check also validates the page envelope and requires the target ID to occur once. Set `PERF_PUBLIC_READ_APPROVED=yes` and `PERF_READ_ROUTES_IMPLEMENTED=yes` after verifying that the running API uses the approved test-only visibility and classification fixture. This covers synthetic fixture data only.
- **Write** sends `POST /api/v1/villages` and persists synthetic Village and `VillageCreated` Audit rows. The required flags `PERF_WRITES_APPROVED=yes` and `PERF_UNDERSTAND_MUTATIONS=yes` record operator opt-in only. Use the exact independently authorized synthetic test-only Contributor session. Supply its `PERF_WRITE_BEARER` through a private process environment and keep it out of command arguments, Git, and logs. The harness has no grant or session provisioning.

Before any mutating load, the human operator must independently match the API process's socket to a session on the intended disposable PostgreSQL cluster and verify isolation, synthetic-only data and credentials, and `VILLAGE_NOMINATIM_ENABLED=false`. Verify that the exact live, unrevoked test session resolves to the expected active principal and authority for Contributor / Create Village Information / W / Village Information with the intended `creation` scope. The existing Village HTTP fixture uses `authorityScope: "synthetic-http-scope"`. Confirm the session and authority expiry cover the runs. The human operator must explicitly enable both write opt-ins after verification. The harness validates flag values and bearer format only.

Every workload requires `PERF_RUN_OPT_IN=yes`, `PERF_SYNTHETIC_ONLY=yes`, a unique `PERF_RUN_ID`, and a `PERF_DB_NAME` ending in `_test`. For a separate fictional FINAL-01 Compose project, set `PERF_DB_NAME=qaryati_final01_demo` and `PERF_COURSEWORK_COMPOSE=yes`. The database name is an operator assertion. Verify the running application's database session before testing. Targets are loopback HTTP origins with explicit ports, redirects are disabled, and HTTP(S)/ALL_PROXY variables in either case are rejected. Runs are bounded to 1–3 VUs and 5–30 seconds with a 0.5-second pause per iteration. Configuration errors omit environment values.

For a Windows coursework benchmark, start `.\demo\start.ps1 -Project qaryati-coursework-perf -Port 43302` and verify the API-to-database connection as described above. For reads, use `final01-demo-orchard` and `Demo Orchard`. For writes, verify the benchmark project's private contributor session and its exact `synthetic-final01` creation scope before enabling the write workload. Keep the benchmark project separate from the interactive demo so writes do not change its dataset.

## Reproduce the isolated smoke on Linux

Use a fresh checkout without a `.env` file. Install locked Node dependencies with `npm ci` and build with `npm run build`. Install k6 from [Grafana's installation guide](https://grafana.com/docs/k6/latest/set-up/install-k6/) and make PostgreSQL 18 server/client tools, k6, `curl`, `openssl`, `ip`, and `ss` available on `PATH`. Record `git rev-parse HEAD`, `node --version`, `postgres --version`, and `k6 version`.

From the repository root as a regular user on a Linux host that supports unprivileged user and network namespaces, open a Bash session with a clean environment and a private network namespace. The API binds all interfaces by default, so bring up loopback as the only interface in this namespace.

```bash
env -i PATH="$PATH" HOME="$HOME" TERM="${TERM:-dumb}" \
  unshare --user --map-current-user --net --keep-caps bash --noprofile --norc
```

In that shell, run the following block. It creates a new PostgreSQL cluster and a dedicated database, without copying or seeding any data.

```bash
set -euo pipefail
set +x
umask 077
test ! -e .env
ip link set lo up
test "$(ip -o link show | cut -d ':' -f 2 | tr -d ' ')" = lo

run_id="smoke_$(openssl rand -hex 6)"
perf_dir=$(mktemp -d /tmp/qaryati-perf.XXXXXXXX)
pgdata="$perf_dir/pgdata"
app_pid=
cleanup() {
  if [[ -n "$app_pid" ]]; then
    kill -TERM "$app_pid" 2>/dev/null || true
    wait "$app_pid" || true
  fi
  if [[ -f "$pgdata/postmaster.pid" ]]; then
    pg_ctl -D "$pgdata" -m fast -w stop || return 1
  fi
  [[ "$perf_dir" == /tmp/qaryati-perf.* && -O "$perf_dir" ]] || return 1
  rm -rf -- "$perf_dir"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

export DB_HOST=127.0.0.1 DB_PORT=5432 DB_USER=qaryati_perf_app
export DB_NAME="qaryati_${run_id}_test"
export DB_PASSWORD="$(openssl rand -hex 24)"
export NODE_ENV=test PORT=3000

initdb -D "$pgdata" -U qaryati_perf_admin --auth-local=trust --auth-host=scram-sha-256
pg_ctl -D "$pgdata" -l "$perf_dir/postgres.log" \
  -o "-h 127.0.0.1 -p $DB_PORT -k $perf_dir -c log_min_error_statement=panic" -w start
admin=(psql -X -h "$perf_dir" -p "$DB_PORT" -U qaryati_perf_admin -d postgres -v ON_ERROR_STOP=1)
"${admin[@]}" -Atc 'SHOW server_version'
"${admin[@]}" -v db="$DB_NAME" <<'SQL'
\getenv app_password DB_PASSWORD
CREATE ROLE qaryati_perf_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD :'app_password';
CREATE DATABASE :"db" OWNER qaryati_perf_app TEMPLATE template0;
REVOKE CONNECT ON DATABASE postgres, template1 FROM PUBLIC;
REVOKE ALL ON DATABASE :"db" FROM PUBLIC;
SQL

npm run migration:run
PGAPPNAME="qaryati-perf-$run_id" node dist/main.js > "$perf_dir/api.log" 2>&1 &
app_pid=$!
health=$(curl --noproxy '*' --retry 10 --retry-connrefused --retry-delay 1 \
  --max-time 3 --fail --silent --show-error --write-out '|%{http_code}' \
  http://127.0.0.1:3000/api/v1/health)
test "$health" = '{"status":"ok","database":"up"}|200'
printf 'Readiness %s\n' "$health"

# Inspect PostgreSQL from its private admin socket after the API health call.
observed=$("${admin[@]}" -At -v db="$DB_NAME" -v app="qaryati-perf-$run_id" <<'SQL'
SELECT datname, usename, client_addr, client_port, pid
FROM pg_stat_activity
WHERE datname = :'db' AND usename = 'qaryati_perf_app'
  AND application_name = :'app' AND client_addr = '127.0.0.1'
  AND backend_type = 'client backend' AND query = 'SELECT 1'
ORDER BY query_start DESC LIMIT 1;
SQL
)
test -n "$observed"
printf 'PostgreSQL session (database|role|client address|client port|backend PID)\n%s\n' "$observed"
client_port=$(cut -d '|' -f 4 <<< "$observed")
ss -Hntp "sport = :$client_port and dport = :$DB_PORT" | grep -F "pid=$app_pid,"

env -i PATH="$PATH" HOME="$perf_dir" PERF_RUN_OPT_IN=yes PERF_SYNTHETIC_ONLY=yes \
  PERF_MODE=smoke PERF_BASE_URL=http://127.0.0.1:3000 PERF_DB_NAME="$DB_NAME" \
  PERF_RUN_ID="$run_id" PERF_VUS=1 PERF_SECONDS=10 \
  k6 run --no-usage-report perf/k6/run.js
```

Save only the sanitized k6 summary and exit code. Exit the namespace shell to stop the application and the test cluster and remove the temporary cluster directory. The cleanup trap stops PostgreSQL before removing the directory and leaves it in place if stopping fails. Recreate the database by running the procedure in a new namespace, which allocates a fresh directory and database name. Scope cleanup to the temporary cluster created and verified for that run. For an authorized synthetic write run, use a freshly prepared disposable database and the same whole-cluster cleanup after the run to remove persisted Village and Audit rows.

## Reproduce the approved business workloads

For reads, follow the namespace, fresh-cluster, migration and socket-verification procedure above. Use a database name such as `qaryati_perf_read_<random>_test`. Replace the API startup command with the test-only entry point below. It uses the application module, HTTP configuration and PostgreSQL repositories with the same visibility and classification fixture as the Village read integration test.

```bash
export VILLAGE_NOMINATIM_ENABLED=false
export PERF_RUN_OPT_IN=yes PERF_SYNTHETIC_ONLY=yes PERF_DB_NAME="$DB_NAME"
PGAPPNAME="qaryati-perf-$run_id" node -r ts-node/register \
  test/support/serve-village-read-fixture.ts > "$perf_dir/api.log" 2>&1 &
app_pid=$!
```

After the readiness and socket checks, verify the list returns `eligible-a` and `eligible-b`, both named `Synthetic Shared Name`, and detail returns `eligible-a`. Warm up the routes once using k6 and exclude that run from the baseline. For each of at least three measured runs, use a distinct run ID and hold the database contents, VUs, duration and application settings fixed. The example emits tagged raw metrics for the list and detail separately.

```bash
trial="read_$(openssl rand -hex 6)"
env -i PATH="$PATH" HOME="$perf_dir" PERF_RUN_OPT_IN=yes PERF_SYNTHETIC_ONLY=yes \
  PERF_MODE=read PERF_BASE_URL=http://127.0.0.1:3000 PERF_DB_NAME="$DB_NAME" \
  PERF_RUN_ID="$trial" PERF_VUS=3 PERF_SECONDS=30 \
  PERF_PUBLIC_READ_APPROVED=yes PERF_READ_ROUTES_IMPLEMENTED=yes \
  PERF_READ_VILLAGE_ID=eligible-a PERF_READ_VILLAGE_DISPLAY_NAME='Synthetic Shared Name' \
  k6 run --no-usage-report --out "json=$perf_dir/$trial.json" perf/k6/run.js
```

For writes, use a separate fresh disposable cluster with Nominatim disabled. Use a database name such as `qaryati_perf_write_<random>_test` and apply all migrations. The test-only setup below reuses the Village HTTP Contributor fixture. Run it in the same private namespace with the restricted application role and the base PERF-01 opt-ins already configured.

```bash
export VILLAGE_NOMINATIM_ENABLED=false
export PERF_RUN_OPT_IN=yes PERF_SYNTHETIC_ONLY=yes PERF_DB_NAME="$DB_NAME"
node -r ts-node/register test/support/prepare-village-write-fixture.ts seed "$perf_dir/bearer"
node -r ts-node/register test/support/prepare-village-write-fixture.ts verify "$perf_dir/bearer"
```

The verifier authenticates the stored token and calls the actual Create Village policy, then prints database and authority metadata for human review. The fixture file holds the bearer with owner-only permissions. Use an independent database cloned from the unmodified synthetic template for each trial. Set `DB_NAME` and `PERF_DB_NAME` to the trial database, then repeat the `verify` command and API socket check. Preserve the same initial state, VUs, duration and startup checks across the baseline and post-change trials. Use distinct run IDs, keep the API and k6 process environments private and remove the credential with the disposable cluster.

Once the human operator has verified the actual environment and enabled both write opt-ins, run the following from the clean private namespace.

```bash
(
  set +x
  export PERF_MODE=write PERF_BASE_URL=http://127.0.0.1:3000
  export PERF_RUN_ID="write_$(openssl rand -hex 6)" PERF_VUS=3 PERF_SECONDS=30
  export PERF_WRITE_BEARER="$(< "$perf_dir/bearer")"
  unset DB_PASSWORD
  k6 run --no-usage-report \
    --system-tags status,method,name,scenario,expected_response,vu,iter \
    --out "json=$perf_dir/$PERF_RUN_ID.json" perf/k6/run.js
)
```

For each write trial, use the `vu` and `iter` metadata on accepted k6 operations to reconcile generated names with persisted names and distinct Village IDs. Confirm exactly one `VillageCreated` Audit row per new Village, with the verified actor, matching change reason, and server-generated timestamp in the run window. Verify the change in total Village and Audit rows agrees with the run and check for missing or extra events. For reads, compare the database contents before and after and verify that the full public list and detail equal the expected fixture projection.

## Refreshed health smoke — 2026-11-28

- Tested code commit `384d7b905daaf08b0cb7438adb4a5a47c0e69cd7` on approved main `5af34d5cf13fdf2e5576f77a0b168e96eefc85ed`.
- Fedora Linux 44 x86-64, Intel Core i7-7500U, Node.js `24.18.0`, npm `11.16.0`, PostgreSQL server `18.6`, and Grafana k6 `1.8.1` (`73b044f9f9`). Ran `node dist/main.js` with `NODE_ENV=test` inside a private namespace with only the loopback interface.
- The fresh `qaryati_smoke_c98531e663cb_test` database received all seven registered migrations and had no seed data. Before k6 started, the readiness probe returned HTTP `200` with `{"status":"ok","database":"up"}` after two startup retries. PostgreSQL recorded the `SELECT 1` readiness query on that database as `qaryati_perf_app`. The session's client port `60776` matched the API process's established socket to `127.0.0.1:5432`.
- k6 ran only `GET /api/v1/health` with 1 VU for 10 seconds in a clean process environment without bearer tokens or proxies. Cleanup verified that the API and PostgreSQL processes stopped and the temporary cluster directory was removed.

| Metric                                         | Result               |
| ---------------------------------------------- | -------------------- |
| k6 requests total / successful / failed        | 20 / 20 / 0          |
| Checks passed / failed                         | 20 / 0               |
| Requests per second                            | 1.974906             |
| HTTP response time average / median            | 4.814 ms / 4.299 ms  |
| HTTP response time p95 / maximum               | 6.923 ms / 14.228 ms |
| `checks` threshold `rate>0.999`                | Passed at 100%       |
| `perf_unexpected_error` threshold `rate<0.001` | Passed at 0%         |
| k6 exit code                                   | 0                    |

## Historical health smoke — 2026-11-27

- Tested code commit `b77d10d0bd229248544ce05ed07ce200a83a7ac5` on approved main `fdb8c8567d266fa9c5d8bddd1d3302930b8192bb`.
- Fedora Linux 44 x86-64, Intel Core i7-7500U, Node.js `24.18.0`, PostgreSQL server `18.6`, and Grafana k6 `1.8.1` (`73b044f9f9`). Ran the built backend via `node dist/main.js` with `NODE_ENV=test`, port `3000`, and PostgreSQL at `127.0.0.1:5432` inside a loopback-only namespace.
- The new `qaryati_smoke_5aec93636c38_test` database had no seed data. All seven registered migrations ran. The readiness probe returned HTTP `200` with `{"status":"ok","database":"up"}`. PostgreSQL recorded `SELECT 1` in the live `qaryati_perf_app` session on that database. Its client port `58950` matched the API process's established socket. The API and PostgreSQL stopped and the temporary cluster was removed after the run.
- Ran `GET /api/v1/health` with 1 VU for 10 seconds, both opt-in flags set, run ID `smoke_5aec93636c38`, and a clean k6 process environment without proxies or bearer tokens. No write workload ran.

| Metric                                         | Result              |
| ---------------------------------------------- | ------------------- |
| Requests total / successful / failed           | 20 / 20 / 0         |
| Checks passed / failed                         | 20 / 0              |
| Requests per second                            | 1.966381            |
| HTTP response time average / median            | 6.87 ms / 3.03 ms   |
| HTTP response time p95 / maximum               | 19.99 ms / 57.76 ms |
| `checks` threshold `rate>0.999`                | Passed at 100%      |
| `perf_unexpected_error` threshold `rate<0.001` | Passed at 0%        |
| k6 exit code                                   | 0                   |

## Interpreting results

The correctness thresholds require `checks: rate>0.999` and `perf_unexpected_error: rate<0.001`. Report request counts and rate from `http_reqs`, HTTP failures from `http_req_failed`, and latency from `http_req_duration`. `perf_successful_operations` counts responses accepted by the workload checks. The harness sets no latency or throughput target.

The repository's Node and Jest guards exercise configuration, response checks and JavaScript syntax without a live target. The redirect guard is a static regression. Report business workloads from at least three comparable runs each. Use the operation tags `read_list`, `read_detail` and `write_village` to report latency, throughput, error rate and successful operations. Record query plans and resource observations before proposing an optimization for owner review. After approval, repeat the same workloads and correctness checks under equivalent conditions. PERF-01 and Issue #29 remain open.

[k6 metrics](https://grafana.com/docs/k6/latest/using-k6/metrics/reference/) · [Thresholds](https://grafana.com/docs/k6/latest/using-k6/thresholds/) · [Constant VUs](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-vus/)
