import { settleAll, throwCollected } from './support/settle-all';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

/** Runs every pending microtask and I/O callback once; not a timed sleep. */
const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

describe('settleAll (integration-test concurrency helper)', () => {
  it('does not settle while a sibling is still running after another failed', async () => {
    const failure = new Error('first sibling failed');
    const running = deferred<string>();
    let settled = false;

    const all = settleAll(
      [Promise.reject(failure), running.promise],
      'siblings failed',
    ).finally(() => {
      settled = true;
    });
    await flush();
    await flush();
    expect(settled).toBe(false);

    running.resolve('done');
    await expect(all).rejects.toBe(failure);
    expect(settled).toBe(true);
  });

  it('reports several failures in input order, not settlement order', async () => {
    const first = deferred<number>();
    const second = deferred<number>();
    const firstError = new Error('first');
    const secondError = new Error('second');

    const all = settleAll(
      [first.promise, Promise.resolve(2), second.promise],
      'siblings failed',
    );
    second.reject(secondError);
    await flush();
    first.reject(firstError);

    const error = await all.catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(AggregateError);
    expect((error as AggregateError).errors).toEqual([firstError, secondError]);
    expect((error as AggregateError).message).toBe('siblings failed');
  });

  it('returns every value in input order when all succeed', async () => {
    const late = deferred<string>();
    const all = settleAll([late.promise, Promise.resolve('b')], 'unused');
    late.resolve('a');
    await expect(all).resolves.toEqual(['a', 'b']);
  });

  it('throws nothing, the single failure unchanged, or an ordered AggregateError', () => {
    const one = new Error('one');
    const two = new Error('two');
    expect(() => throwCollected([], 'm')).not.toThrow();
    expect(() => throwCollected([one], 'm')).toThrow(one);
    try {
      throwCollected([one, two], 'm');
      throw new Error('expected an AggregateError');
    } catch (error) {
      expect(error).toBeInstanceOf(AggregateError);
      expect((error as AggregateError).errors).toEqual([one, two]);
    }
  });
});
