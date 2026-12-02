import { spawnSync } from 'node:child_process';

describe('PERF-01 k6 harness safety gate (Node tests, no HTTP traffic)', () => {
  it('passes the pure configuration safety tests without a live target', () => {
    const run = spawnSync(
      process.execPath,
      [
        '--test',
        '--test-reporter=tap',
        '--test-isolation=none',
        'perf/k6/config.test.mjs',
      ],
      {
        cwd: process.cwd(),
        encoding: 'utf8',
        timeout: 15000,
      },
    );

    expect(run.error).toBeUndefined();
    expect(run.status).toBe(0);
    expect(run.stdout).toMatch(/^# tests 11$/m);
    expect(run.stdout).toMatch(/^# pass 11$/m);
  });

  it.each([
    'perf/k6/config.mjs',
    'perf/k6/read-response.mjs',
    'perf/k6/run.js',
  ])('%s parses as JavaScript without starting k6', (file) => {
    const check = spawnSync(process.execPath, ['--check', file], {
      cwd: process.cwd(),
      encoding: 'utf8',
      timeout: 5000,
    });
    expect(check.status).toBe(0);
  });
});
