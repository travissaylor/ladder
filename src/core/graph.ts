/** Word-graph primitives: two words are linked when they differ in exactly one letter. */

export interface WordGraph {
  /** Sorted, de-duplicated words. A word's position here is its node id. */
  readonly words: readonly string[];
  readonly indexOf: ReadonlyMap<string, number>;
  /** neighbors[i] lists the node ids one letter away from words[i]. */
  readonly neighbors: readonly (readonly number[])[];
}

/** Number of positions where the two words differ. Words of unequal length count as all different. */
export function countDifferences(a: string, b: string): number {
  if (a.length !== b.length) return Math.max(a.length, b.length);
  let count = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) count++;
  }
  return count;
}

/** The index of the single changed letter, or -1 unless exactly one letter differs. */
export function changedIndex(a: string, b: string): number {
  if (a.length !== b.length) return -1;
  let found = -1;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      if (found !== -1) return -1;
      found = i;
    }
  }
  return found;
}

export function buildGraph(input: Iterable<string>): WordGraph {
  const words = [...new Set(input)].sort();
  const indexOf = new Map<string, number>();
  words.forEach((word, i) => indexOf.set(word, i));

  // Words sharing a pattern such as "c_ld" are all one letter apart.
  const buckets = new Map<string, number[]>();
  words.forEach((word, id) => {
    for (let i = 0; i < word.length; i++) {
      const pattern = `${word.slice(0, i)}_${word.slice(i + 1)}`;
      const bucket = buckets.get(pattern);
      if (bucket) bucket.push(id);
      else buckets.set(pattern, [id]);
    }
  });

  const neighbors: number[][] = words.map(() => []);
  for (const bucket of buckets.values()) {
    for (const a of bucket) {
      for (const b of bucket) {
        if (a !== b) neighbors[a]!.push(b);
      }
    }
  }
  for (const list of neighbors) list.sort((a, b) => a - b);
  return { words, indexOf, neighbors };
}

/**
 * Breadth-first distances (in steps) from `source` to every node, -1 where unreachable.
 * With `allowed`, the search only walks through nodes whose flag is set.
 */
export function distancesFrom(graph: WordGraph, source: number, allowed?: Uint8Array): Int16Array {
  const dist = new Int16Array(graph.words.length).fill(-1);
  if (allowed && !allowed[source]) return dist;
  dist[source] = 0;
  const queue = [source];
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head]!;
    const next = dist[node]! + 1;
    for (const neighbor of graph.neighbors[node]!) {
      if (dist[neighbor] !== -1) continue;
      if (allowed && !allowed[neighbor]) continue;
      dist[neighbor] = next;
      queue.push(neighbor);
    }
  }
  return dist;
}

/** One shortest path from `from` to `to` as node ids (both ends included), or null if none exists. */
export function shortestPath(
  graph: WordGraph,
  from: number,
  to: number,
  allowed?: Uint8Array,
): number[] | null {
  const dist = distancesFrom(graph, to, allowed);
  if (dist[from] === -1) return null;
  const path = [from];
  let node = from;
  while (node !== to) {
    const step = graph.neighbors[node]!.find((n) => dist[n] === dist[node]! - 1);
    if (step === undefined) return null;
    path.push(step);
    node = step;
  }
  return path;
}
