import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildGraph, changedIndex, countDifferences, distancesFrom, shortestPath } from '../src/core/graph.ts';

test('countDifferences counts differing positions', () => {
  assert.equal(countDifferences('cold', 'cold'), 0);
  assert.equal(countDifferences('cold', 'cord'), 1);
  assert.equal(countDifferences('cold', 'warm'), 4);
  assert.equal(countDifferences('cold', 'colds'), 5);
});

test('changedIndex finds the single changed letter', () => {
  assert.equal(changedIndex('cold', 'cord'), 2);
  assert.equal(changedIndex('cold', 'bold'), 0);
  assert.equal(changedIndex('cold', 'colt'), 3);
});

test('changedIndex rejects zero, two or more changes, and other lengths', () => {
  assert.equal(changedIndex('cold', 'cold'), -1);
  assert.equal(changedIndex('cold', 'card'), -1);
  assert.equal(changedIndex('cold', 'dloc'), -1);
  assert.equal(changedIndex('cold', 'col'), -1);
  assert.equal(changedIndex('cold', 'colds'), -1);
});

test('buildGraph links exactly the words one letter apart', () => {
  const graph = buildGraph(['warm', 'cold', 'cord', 'card', 'ward', 'cold']);
  assert.deepEqual(graph.words, ['card', 'cold', 'cord', 'ward', 'warm']);
  const linked = (a: string, b: string) => graph.neighbors[graph.indexOf.get(a)!]!.includes(graph.indexOf.get(b)!);
  for (const a of graph.words) {
    for (const b of graph.words) {
      assert.equal(linked(a, b), changedIndex(a, b) !== -1, `${a}-${b}`);
    }
  }
});

test('distancesFrom gives breadth-first distances and -1 when unreachable', () => {
  const graph = buildGraph(['cold', 'cord', 'card', 'ward', 'warm', 'zzzz']);
  const dist = distancesFrom(graph, graph.indexOf.get('cold')!);
  const at = (word: string) => dist[graph.indexOf.get(word)!];
  assert.equal(at('cold'), 0);
  assert.equal(at('cord'), 1);
  assert.equal(at('card'), 2);
  assert.equal(at('ward'), 3);
  assert.equal(at('warm'), 4);
  assert.equal(at('zzzz'), -1);
});

test('distancesFrom with a mask walks only through allowed words', () => {
  // cold-cord-word-worm-warm and cold-cord-corm-worm-warm are the only routes.
  const graph = buildGraph(['cold', 'cord', 'word', 'worm', 'warm', 'corm']);
  const mask = (...banned: string[]) => Uint8Array.from(graph.words, (word) => (banned.includes(word) ? 0 : 1));
  const cold = graph.indexOf.get('cold')!;
  const warm = graph.indexOf.get('warm')!;
  assert.equal(distancesFrom(graph, cold)[warm], 4);
  assert.equal(distancesFrom(graph, cold, mask('word'))[warm], 4);
  assert.equal(distancesFrom(graph, cold, mask('word', 'corm'))[warm], -1);
  assert.equal(distancesFrom(graph, cold, mask('cold'))[warm], -1, 'a banned source reaches nothing');
});

test('shortestPath returns a valid shortest chain or null', () => {
  const graph = buildGraph(['cold', 'cord', 'card', 'ward', 'warm', 'zzzz']);
  const id = (word: string) => graph.indexOf.get(word)!;
  const path = shortestPath(graph, id('cold'), id('warm'))!.map((n) => graph.words[n]);
  assert.deepEqual(path, ['cold', 'cord', 'card', 'ward', 'warm']);
  assert.equal(shortestPath(graph, id('cold'), id('zzzz')), null);
  assert.deepEqual(shortestPath(graph, id('cold'), id('cold')), [id('cold')]);
});
