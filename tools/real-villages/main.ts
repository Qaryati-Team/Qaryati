import { readFileSync } from 'node:fs';
import { validateStagedDataset } from './validate';

function run(args: string[]) {
  const [action, file, ...extra] = args;
  if (action !== 'validate' || !file || extra.length !== 0) {
    throw new Error(
      'Only offline validation is supported. Usage: npm run real-villages -- validate <local-manifest.json>',
    );
  }

  let input: unknown;
  try {
    input = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    throw new Error('Unable to read a valid local JSON manifest.');
  }
  return validateStagedDataset(input);
}

try {
  const summary = run(process.argv.slice(2));
  process.stdout.write(JSON.stringify(summary) + '\n');
} catch (error) {
  process.stderr.write(
    (error instanceof Error ? error.message : 'Validation failed.') + '\n',
  );
  process.exitCode = 1;
}
