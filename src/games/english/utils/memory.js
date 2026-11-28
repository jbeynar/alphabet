// Memory of the English game: one localStorage object { <word key>: <times shown> }.
// The next word is the first key with the smallest count, so every word is shown
// a similar number of times. Keys are created once in a random order.

const STORAGE_KEY = 'english.memory'

function shuffle(list) {
    const result = [...list]
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[result[i], result[j]] = [result[j], result[i]]
    }
    return result
}

function readStored() {
    try {
        const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY))
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
    } catch {
        return {}
    }
}

function save(memory) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(memory))
    } catch {}
}

function isCount(value) {
    return Number.isInteger(value) && value >= 0
}

// Loads the memory and syncs it with the current word keys: unknown keys are dropped,
// missing ones are appended (shuffled) at the current minimum so they do not have to
// "catch up" by being shown over and over. A fresh memory starts with every key at 0.
export function loadMemory(keys) {
    const stored = readStored()
    const known = new Set(keys)
    const memory = {}
    for (const [key, value] of Object.entries(stored)) {
        if (known.has(key) && isCount(value)) memory[key] = value
    }
    const counts = Object.values(memory)
    const start = counts.length ? Math.min(...counts) : 0
    const missing = keys.filter(key => !(key in memory))
    for (const key of shuffle(missing)) memory[key] = start

    if (JSON.stringify(memory) !== JSON.stringify(stored)) save(memory)
    return memory
}

// First key with the smallest count, skipping `excludeKey` (the word shown right now).
export function pickKey(memory, excludeKey) {
    let best
    for (const key of Object.keys(memory)) {
        if (key === excludeKey) continue
        if (best === undefined || memory[key] < memory[best]) best = key
    }
    return best
}

// Counts one more display of `key`; returns the updated memory (key order is kept).
export function recordShown(memory, key) {
    const updated = { ...memory, [key]: (memory[key] ?? 0) + 1 }
    save(updated)
    return updated
}
