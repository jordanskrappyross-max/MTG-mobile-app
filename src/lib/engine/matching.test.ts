import { describe, expect, it } from 'vitest'
import { minCostPerfectMatching } from './matching'
import { seededRandom } from './testHelpers'

type Costs = (number | null)[][]

function bruteForce(costs: Costs, left: number[]): number | null {
  if (left.length === 0) return 0
  const [first, ...rest] = left
  let best: number | null = null
  for (const other of rest) {
    const cost = costs[first][other]
    if (cost === null) continue
    const sub = bruteForce(costs, rest.filter((x) => x !== other))
    if (sub !== null && (best === null || sub + cost < best)) best = sub + cost
  }
  return best
}

describe('minCostPerfectMatching', () => {
  it('handles the smallest cases', () => {
    expect(minCostPerfectMatching(0, () => 1)).toEqual([])
    expect(minCostPerfectMatching(2, () => 5)).toEqual([1, 0])
    expect(minCostPerfectMatching(2, () => null)).toBeNull()
    expect(minCostPerfectMatching(3, () => 1)).toBeNull()
  })

  it('matches the brute-force answer on thousands of random cases', () => {
    const random = seededRandom(42)
    let impossible = 0
    for (let run = 0; run < 4000; run++) {
      const n = 2 * (1 + Math.floor(random() * 5))
      const density = 0.2 + random() * 0.8
      const range = random() < 0.5 ? 4 : 1000
      const costs: Costs = Array.from({ length: n }, () => new Array<number | null>(n).fill(null))
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++)
          if (random() < density) costs[i][j] = costs[j][i] = Math.floor(random() * range)

      const partner = minCostPerfectMatching(n, (i, j) => costs[i][j])
      const best = bruteForce(costs, costs.map((_, i) => i))
      if (best === null) {
        impossible++
        expect(partner).toBeNull()
        continue
      }
      let total = 0
      partner!.forEach((other, i) => {
        expect(partner![other]).toBe(i)
        total += costs[i][other]!
      })
      expect(total / 2).toBe(best)
    }
    expect(impossible).toBeGreaterThan(100)
  })
})
