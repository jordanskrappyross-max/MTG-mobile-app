/** Returns a number from 0 up to (not including) 1, like Math.random. */
export type RandomSource = () => number

/** A copy of the list in random order. Every order is equally likely. */
export function shuffled<T>(items: T[], random: RandomSource = Math.random): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
