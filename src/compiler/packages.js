// The WASM resolver is synchronous. Collect misses and fetch between passes.
const packages = new Set([
  'cetz-0.3.4',
  'cetz-0.4.2',
  'circuiteria-0.2.1',
  'digidraw-0.9.2',
  'fletcher-0.5.8',
  'jogs-0.2.4',
  'k-mapper-1.4.0',
  'keyle-0.3.0',
  'oxifmt-0.2.1',
  'pintorita-0.1.4',
  'scoryst-0.2.0',
  'tidy-0.3.0',
  'zap-0.6.0',
  'cetz-0.5.2',
  'lilaq-0.6.0',
  'elembic-1.1.1',
  'oxifmt-1.0.0',
  'tiptoe-0.4.0',
  'zero-0.6.1',
])
export const availablePackages = [...packages].map(
  (key) => '@preview/' + key.replace(/-(?=\d+\.\d+\.\d+$)/, ':'),
)

export function packageRegistry(memory, loadPackage) {
  const cache = new Map()
  const missing = new Set()
  return {
    async retry() {
      if (!missing.size) return false
      const names = [...missing]
      missing.clear()
      await Promise.all(
        names.map(async (name) => {
          const archive = await loadPackage(name)
          cache.set(name, { archive })
        }),
      )
      return true
    },
    resolve({ namespace, name, version }, context) {
      const key = name + '-' + version
      if (namespace !== 'preview' || !packages.has(key)) return
      const pkg = cache.get(key)
      if (!pkg) {
        missing.add(key)
        return
      }
      const root = '/@memory/fetch/packages/' + key
      if (!pkg.files) {
        const files = []
        context.untar(pkg.archive, (path, data, mtime) =>
          files.push([root + '/' + path, data, new Date(mtime)]),
        )
        pkg.files = files
        delete pkg.archive
      }
      for (const file of pkg.files) memory.insertFile(...file)
      return root
    },
  }
}
