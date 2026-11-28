function randomInt(min, max) {
    return min + Math.floor(Math.random() * (max - min + 1))
}

function shuffleArray(array) {
    const shuffled = [...array]
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
    }
    return shuffled
}

function minFactor(max, difficulty) {
    return difficulty === 'hard' ? Math.max(1, Math.ceil((max * 2) / 5)) : 1
}

export function factorRange({ maxA, maxB, difficulty }) {
    return { minA: minFactor(maxA, difficulty), maxA, minB: minFactor(maxB, difficulty), maxB }
}

// Commutative key: 6 × 7 and 7 × 6 are the same operation.
export function questionKey({ a, b }) {
    return `${Math.min(a, b)}x${Math.max(a, b)}`
}

// Picks factors whose operation is not in `usedKeys` (oldest first). When every possible
// operation was already used, the one used the longest time ago is repeated.
function pickFactors(range, usedKeys) {
    const { minA, maxA, minB, maxB } = range
    const byKey = new Map()
    for (let a = minA; a <= maxA; a++) {
        for (let b = minB; b <= maxB; b++) {
            const key = questionKey({ a, b })
            if (!byKey.has(key)) byKey.set(key, [])
            byKey.get(key).push({ a, b })
        }
    }
    const keys = [...byKey.keys()]
    const used = new Set(usedKeys)
    const fresh = keys.filter(key => !used.has(key))
    let key
    if (fresh.length) {
        key = fresh[randomInt(0, fresh.length - 1)]
    } else {
        key = keys.reduce((oldest, candidate) =>
            usedKeys.lastIndexOf(candidate) < usedKeys.lastIndexOf(oldest) ? candidate : oldest)
    }
    const variants = byKey.get(key)
    return variants[randomInt(0, variants.length - 1)]
}

function buildDistractors(a, b, correct, count, { minA, maxA, minB, maxB }) {
    const picked = new Set()
    const tryAdd = value => {
        if (picked.size >= count) return
        if (!Number.isInteger(value) || value <= 0 || value === correct || picked.has(value)) return
        picked.add(value)
    }

    const neighbours = shuffleArray([
        a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b,
        a * (b + 2), a * (b - 2), (a + 2) * b, (a - 2) * b,
    ])
    neighbours.forEach(tryAdd)

    shuffleArray([correct + 1, correct - 1, correct + 2, correct - 2, correct + 10, correct - 10]).forEach(tryAdd)

    let guard = 0
    while (picked.size < count && guard < 200) {
        tryAdd(randomInt(minA, maxA) * randomInt(minB, maxB))
        guard++
    }
    guard = 0
    while (picked.size < count && guard < 200) {
        tryAdd(randomInt(1, maxA * maxB + 10))
        guard++
    }
    return [...picked]
}

export function generateQuestion(settings, usedKeys = []) {
    const range = factorRange(settings)
    const { a, b } = pickFactors(range, usedKeys)
    const correct = a * b
    const distractors = buildDistractors(a, b, correct, settings.answerCount - 1, range)
    const answers = shuffleArray([correct, ...distractors])
    return { a, b, correct, answers, correctIndex: answers.indexOf(correct) }
}
