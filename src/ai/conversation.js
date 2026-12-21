/** @typedef {string | File} Thread */
export function conversation() {
  /** @type {Map<Thread, Array<{user:string,assistant:string}>>} */
  const turns = new Map()
  return {
    /** @param {Thread} thread */
    get(thread) {
      return turns.get(thread) ?? []
    },
    /** @param {Thread} thread @param {string} user @param {string} assistant */
    add(thread, user, assistant) {
      turns.set(thread, [...this.get(thread), { user, assistant }].slice(-8))
    },
    /** @param {Thread} thread */
    delete(thread) {
      turns.delete(thread)
    },
    clear() {
      turns.clear()
    },
  }
}
