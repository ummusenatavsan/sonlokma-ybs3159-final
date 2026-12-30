import { readFileSync, renameSync, writeFileSync } from 'node:fs'

export function demoJournal<T>(path: string, key: (entry: T) => string) {
  let history: T[] = []
  try {
    history = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  const latest = new Map(history.map(entry => [key(entry), entry]))
  return {
    get: (id: string) => latest.get(id),
    values: () => [...latest.values()],
    append(entry: T) {
      const next = [...history, entry]
      writeFileSync(path + '.tmp', JSON.stringify(next) + '\n', { mode: 0o600 })
      renameSync(path + '.tmp', path)
      history = next
      latest.set(key(entry), entry)
    },
  }
}
