import { describe, expect, it } from 'vitest'
import { isValidResult } from './index'

const valid = (score: string, options: Parameters<typeof isValidResult>[1]) => {
  const [player1Games, player2Games] = score.split('-').map(Number)
  return isValidResult({ player1Games, player2Games }, options)
}

describe('isValidResult', () => {
  it('accepts exactly the six best-of-3 scores', () => {
    const accepted: string[] = []
    for (let a = 0; a <= 3; a++)
      for (let b = 0; b <= 3; b++) if (valid(`${a}-${b}`, { bestOf: 3, allowDraw: true })) accepted.push(`${a}-${b}`)
    expect(accepted.sort()).toEqual(['0-0', '0-2', '1-1', '1-2', '2-0', '2-1'])
  })

  it('accepts a win, a loss or a draw in best of 1', () => {
    for (const good of ['1-0', '0-1', '0-0']) expect(valid(good, { bestOf: 1, allowDraw: true })).toBe(true)
    for (const bad of ['2-0', '1-1', '2-1']) expect(valid(bad, { bestOf: 1, allowDraw: true })).toBe(false)
  })

  it('refuses draws in the top cut', () => {
    for (const draw of ['1-1', '0-0']) expect(valid(draw, { bestOf: 3, allowDraw: false })).toBe(false)
    expect(valid('2-1', { bestOf: 3, allowDraw: false })).toBe(true)
    expect(valid('0-0', { bestOf: 1, allowDraw: false })).toBe(false)
  })
})
