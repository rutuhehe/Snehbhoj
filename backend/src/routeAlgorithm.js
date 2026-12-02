export class MinHeap {
  #items = [];

  get size() { return this.#items.length; }

  push(item) {
    const items = this.#items;
    items.push(item);
    let index = items.length - 1;
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (items[parent].priority <= item.priority) break;
      items[index] = items[parent];
      index = parent;
    }
    items[index] = item;
  }

  pop() {
    if (!this.#items.length) return null;
    const first = this.#items[0];
    const last = this.#items.pop();
    if (this.#items.length) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < this.#items.length && this.#items[left].priority < (smallest === index ? last.priority : this.#items[smallest].priority)) smallest = left;
        if (right < this.#items.length && this.#items[right].priority < (smallest === index ? last.priority : this.#items[smallest].priority)) smallest = right;
        if (smallest === index) break;
        this.#items[index] = this.#items[smallest];
        index = smallest;
      }
      this.#items[index] = last;
    }
    return first;
  }
}

/** Dijkstra over the shared, undirected network. Blocked connections are excluded. */
export function dijkstra(locations, connections, startId, destinationId) {
  const ids = new Set(locations.map((location) => Number(location.id)));
  const start = Number(startId);
  const destination = Number(destinationId);
  if (!ids.has(start) || !ids.has(destination)) throw new Error('Route stop references an unknown location.');
  if (start === destination) return { locationIds: [start], timeMin: 0 };

  const graph = new Map([...ids].map((id) => [id, []]));
  for (const connection of connections) {
    if (connection.blocked) continue;
    const from = Number(connection.from_id);
    const to = Number(connection.to_id);
    const weight = Number(connection.time_min);
    if (!graph.has(from) || !graph.has(to) || !Number.isFinite(weight) || weight <= 0) continue;
    graph.get(from).push({ id: to, weight });
    graph.get(to).push({ id: from, weight });
  }

  const distances = new Map([...ids].map((id) => [id, Infinity]));
  const previous = new Map();
  const heap = new MinHeap();
  distances.set(start, 0);
  heap.push({ id: start, priority: 0 });

  while (heap.size) {
    const current = heap.pop();
    if (current.priority !== distances.get(current.id)) continue;
    if (current.id === destination) break;
    for (const edge of graph.get(current.id)) {
      const candidate = current.priority + edge.weight;
      if (candidate < distances.get(edge.id)) {
        distances.set(edge.id, candidate);
        previous.set(edge.id, current.id);
        heap.push({ id: edge.id, priority: candidate });
      }
    }
  }

  if (!Number.isFinite(distances.get(destination))) return null;
  const locationIds = [destination];
  let cursor = destination;
  while (cursor !== start) {
    cursor = previous.get(cursor);
    if (cursor === undefined) return null;
    locationIds.push(cursor);
  }
  locationIds.reverse();
  return { locationIds, timeMin: distances.get(destination) };
}
