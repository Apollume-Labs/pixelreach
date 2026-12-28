import { describe, expect, it, vi } from 'vitest';
import { LatestQueue, type Port } from '../../src/workers/latest';

function setup() {
  const sent: { n: number; id: number }[] = [];
  const port: Port = {
    postMessage: (message) => sent.push(message as { n: number; id: number }),
    onmessage: null,
    onerror: null,
    terminate: vi.fn(),
  };
  const results: string[] = [];
  const errors: string[] = [];
  const queue = new LatestQueue<{ n: number }, string>(
    port,
    (result, input) => results.push(`${input.n}:${result}`),
    (message) => errors.push(message),
  );
  const answer = (result: string) =>
    port.onmessage!({ data: { id: sent.at(-1)!.id, result } } as MessageEvent);
  return { queue, sent, results, errors, answer, port };
}

describe('LatestQueue', () => {
  it('skips work that is out of date', () => {
    const { queue, sent, results, answer } = setup();
    queue.push({ n: 1 });
    queue.push({ n: 2 });
    queue.push({ n: 3 });
    expect(sent.map((m) => m.n)).toEqual([1]);
    answer('a');
    expect(sent.map((m) => m.n)).toEqual([1, 3]);
    answer('b');
    expect(results).toEqual(['1:a', '3:b']);
  });

  it('goes on after an error', () => {
    const { queue, sent, errors, port } = setup();
    queue.push({ n: 1 });
    queue.push({ n: 2 });
    port.onerror!({ message: 'boom' } as ErrorEvent);
    expect(errors).toEqual(['boom']);
    expect(sent.map((m) => m.n)).toEqual([1, 2]);
  });
});
