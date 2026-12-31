interface Edge {
  u: number
  v: number
  w: number
}

const FREE = -1
const OUTER = 0
const INNER = 1

/**
 * Splits `count` items (numbered from 0) into pairs with the lowest total cost.
 * `cost` returns a whole number of 0 or more, or null if two items can't be paired.
 * It's called once per pair. Returns each item's partner, or null if there's no
 * way to pair everyone.
 *
 * This is Edmonds' blossom algorithm, a standard method that is guaranteed to
 * find the best answer. Trying every arrangement would be far too slow (20
 * players have over 650 million), and pairing greedily from the top can get
 * stuck in a rematch that a better arrangement avoids.
 */
export function minCostPerfectMatching(
  count: number,
  cost: (i: number, j: number) => number | null,
): number[] | null {
  if (count % 2 === 1) return null
  if (count === 0) return []

  const costs: { i: number; j: number; value: number }[] = []
  for (let i = 0; i < count; i++)
    for (let j = i + 1; j < count; j++) {
      const value = cost(i, j)
      if (value !== null) costs.push({ i, j, value })
    }

  // The algorithm finds the highest total weight. Flipping cost into a weight with
  // a large base makes one more pair always beat any saving, so it pairs everyone
  // whenever that's possible.
  const base = costs.reduce((max, c) => Math.max(max, c.value), 0) * (count / 2) + 1
  const partner = maxWeightMatching(
    count,
    costs.map((c) => ({ u: c.i + 1, v: c.j + 1, w: base - c.value })),
  )
  return partner.includes(0) ? null : partner.map((p) => p - 1)
}

/**
 * Maximum weight matching in O(n^3). Vertices are 1 to n; numbers above n are
 * "blossoms" (odd cycles folded into one vertex), and 0 means "none".
 * Returns the partner of vertices 1 to n, or 0 for unmatched ones.
 */
function maxWeightMatching(n: number, edges: Edge[]): number[] {
  const size = 2 * n + 1
  const zeros = () => new Array<number>(size).fill(0)
  const g: Edge[][] = Array.from({ length: size }, (_, u) => Array.from({ length: size }, (_, v) => ({ u, v, w: 0 })))
  const label = zeros()
  const mate = zeros()
  const slack = zeros()
  const top = zeros() // the outermost blossom each vertex is in
  const parent = zeros()
  const side = zeros()
  const visited = zeros()
  const inner: number[][] = Array.from({ length: size }, () => []) // the cycle inside each blossom
  const childWith: number[][] = Array.from({ length: size }, zeros) // [blossom][vertex] -> child holding it
  let queue: number[] = []
  let used = n
  let visit = 0

  let maxWeight = 0
  for (const { u, v, w } of edges) {
    g[u][v] = { u, v, w }
    g[v][u] = { u: v, v: u, w }
    maxWeight = Math.max(maxWeight, w)
  }
  for (let u = 1; u <= n; u++) {
    top[u] = u
    childWith[u][u] = u
    label[u] = maxWeight
  }

  const delta = (e: Edge) => label[e.u] + label[e.v] - 2 * g[e.u][e.v].w

  function updateSlack(u: number, x: number) {
    if (!slack[x] || delta(g[u][x]) < delta(g[slack[x]][x])) slack[x] = u
  }

  function setSlack(x: number) {
    slack[x] = 0
    for (let u = 1; u <= n; u++) if (g[u][x].w > 0 && top[u] !== x && side[top[u]] === OUTER) updateSlack(u, x)
  }

  function enqueue(x: number) {
    if (x <= n) queue.push(x)
    else inner[x].forEach(enqueue)
  }

  function setTop(x: number, b: number) {
    top[x] = b
    if (x > n) for (const child of inner[x]) setTop(child, b)
  }

  /** Position of a child in a blossom's cycle, flipping the cycle so it's even. */
  function evenPosition(b: number, child: number): number {
    const at = inner[b].indexOf(child)
    if (at % 2 === 0) return at
    inner[b] = [inner[b][0], ...inner[b].slice(1).reverse()]
    return inner[b].length - at
  }

  function setMate(u: number, v: number) {
    const e = g[u][v]
    mate[u] = e.v
    if (u <= n) return
    const child = childWith[u][e.u]
    const at = evenPosition(u, child)
    for (let i = 0; i < at; i++) setMate(inner[u][i], inner[u][i ^ 1])
    setMate(child, v)
    inner[u] = [...inner[u].slice(at), ...inner[u].slice(0, at)]
  }

  function augment(u: number, v: number) {
    for (;;) {
      const next = top[mate[u]]
      setMate(u, v)
      if (!next) return
      setMate(next, top[parent[next]])
      u = top[parent[next]]
      v = next
    }
  }

  function commonAncestor(u: number, v: number): number {
    visit++
    while (u || v) {
      if (u) {
        if (visited[u] === visit) return u
        visited[u] = visit
        u = top[mate[u]]
        if (u) u = top[parent[u]]
      }
      ;[u, v] = [v, u]
    }
    return 0
  }

  function addBlossom(u: number, ancestor: number, v: number) {
    let b = n + 1
    while (b <= used && top[b]) b++
    if (b > used) used++
    label[b] = 0
    side[b] = OUTER
    mate[b] = mate[ancestor]

    const branch = (from: number) => {
      const path: number[] = []
      for (let x = from; x !== ancestor; ) {
        const y = top[mate[x]]
        path.push(x, y)
        enqueue(y)
        x = top[parent[y]]
      }
      return path
    }
    inner[b] = [ancestor, ...branch(u).reverse(), ...branch(v)]
    setTop(b, b)

    for (let x = 1; x <= used; x++) {
      g[b][x] = { u: b, v: x, w: 0 }
      g[x][b] = { u: x, v: b, w: 0 }
    }
    childWith[b].fill(0)
    for (const child of inner[b]) {
      for (let x = 1; x <= used; x++) {
        if (g[child][x].w > 0 && (g[b][x].w === 0 || delta(g[child][x]) < delta(g[b][x]))) {
          g[b][x] = g[child][x]
          g[x][b] = g[x][child]
        }
      }
      for (let x = 1; x <= n; x++) if (childWith[child][x]) childWith[b][x] = child
    }
    setSlack(b)
  }

  function expandBlossom(b: number) {
    for (const child of inner[b]) setTop(child, child)
    const entry = childWith[b][g[b][parent[b]].u]
    const at = evenPosition(b, entry)
    const cycle = inner[b]
    for (let i = 0; i < at; i += 2) {
      const x = cycle[i]
      const next = cycle[i + 1]
      parent[x] = g[next][x].u
      side[x] = INNER
      side[next] = OUTER
      slack[x] = 0
      setSlack(next)
      enqueue(next)
    }
    side[entry] = INNER
    parent[entry] = parent[b]
    for (let i = at + 1; i < cycle.length; i++) {
      side[cycle[i]] = FREE
      setSlack(cycle[i])
    }
    top[b] = 0
  }

  /** Follows an edge that has become usable. True if it completed a better matching. */
  function followEdge(e: Edge): boolean {
    const u = top[e.u]
    const v = top[e.v]
    if (side[v] === FREE) {
      parent[v] = e.u
      side[v] = INNER
      const next = top[mate[v]]
      slack[v] = 0
      slack[next] = 0
      side[next] = OUTER
      enqueue(next)
    } else if (side[v] === OUTER) {
      const ancestor = commonAncestor(u, v)
      if (!ancestor) {
        augment(u, v)
        augment(v, u)
        return true
      }
      addBlossom(u, ancestor, v)
    }
    return false
  }

  /** Adds one more pair to the matching. False when no more can be added. */
  function improve(): boolean {
    side.fill(FREE)
    slack.fill(0)
    queue = []
    for (let x = 1; x <= used; x++) {
      if (top[x] === x && !mate[x]) {
        parent[x] = 0
        side[x] = OUTER
        enqueue(x)
      }
    }
    if (queue.length === 0) return false

    for (;;) {
      for (let head = 0; head < queue.length; head++) {
        const u = queue[head]
        if (side[top[u]] === INNER) continue
        for (let v = 1; v <= n; v++) {
          if (g[u][v].w === 0 || top[u] === top[v]) continue
          if (delta(g[u][v]) > 0) updateSlack(u, top[v])
          else if (followEdge(g[u][v])) return true
        }
      }

      let step = Infinity
      for (let b = n + 1; b <= used; b++) if (top[b] === b && side[b] === INNER) step = Math.min(step, label[b] / 2)
      for (let x = 1; x <= used; x++) {
        if (top[x] !== x || !slack[x]) continue
        if (side[x] === FREE) step = Math.min(step, delta(g[slack[x]][x]))
        else if (side[x] === OUTER) step = Math.min(step, delta(g[slack[x]][x]) / 2)
      }
      for (let u = 1; u <= n; u++) {
        if (side[top[u]] === OUTER) {
          if (label[u] <= step) return false
          label[u] -= step
        } else if (side[top[u]] === INNER) label[u] += step
      }
      for (let b = n + 1; b <= used; b++) {
        if (top[b] !== b) continue
        if (side[b] === OUTER) label[b] += 2 * step
        else if (side[b] === INNER) label[b] -= 2 * step
      }

      queue = []
      for (let x = 1; x <= used; x++) {
        if (top[x] === x && slack[x] && top[slack[x]] !== x && delta(g[slack[x]][x]) === 0) {
          if (followEdge(g[slack[x]][x])) return true
        }
      }
      for (let b = n + 1; b <= used; b++) {
        if (top[b] === b && side[b] === INNER && label[b] === 0) expandBlossom(b)
      }
    }
  }

  while (improve());
  return mate.slice(1, n + 1)
}
