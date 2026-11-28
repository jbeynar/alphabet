import { useCallback, useEffect, useRef, useState } from 'react'
import BackButton from '../../components/BackButton'
import MuteButton from '../../components/MuteButton'
import SettingsScreen, { SETTINGS_LIMITS, PLAYER_OPTIONS, DIFFICULTY_OPTIONS } from './components/SettingsScreen'
import Question from './components/Question'
import FaceFeedback from '../../components/FaceFeedback'
import HistoryBar from '../../components/HistoryBar'
import RoundSummary from '../../components/RoundSummary'
import { generateQuestion, questionKey } from './utils/questions'
import { playGentleWrong } from '../../utils/sounds'
import { speakWord } from '../../utils/browserSpeech'
import './MultiplicationGame.css'

const DEFAULT_SETTINGS = { players: 1, maxA: 7, maxB: 7, answerCount: 4, difficulty: 'easy' }
const NEXT_QUESTION_DELAY = 3000
const NEXT_QUESTION_DELAY_MUTED = 1200
const MUTED_STORAGE_KEY = 'multiplication.muted'
const SETTINGS_STORAGE_KEY = 'multiplication.settings'

function readMuted() {
    try {
        return localStorage.getItem(MUTED_STORAGE_KEY) === '1'
    } catch {
        return false
    }
}

function readSettings() {
    try {
        const stored = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY))
        if (!stored || typeof stored !== 'object') return DEFAULT_SETTINGS
        const settings = { ...DEFAULT_SETTINGS }
        for (const key of Object.keys(SETTINGS_LIMITS)) {
            const { min, max } = SETTINGS_LIMITS[key]
            if (Number.isInteger(stored[key]) && stored[key] >= min && stored[key] <= max) settings[key] = stored[key]
        }
        if (PLAYER_OPTIONS.some(o => o.value === stored.players)) settings.players = stored.players
        if (DIFFICULTY_OPTIONS.some(o => o.value === stored.difficulty)) settings.difficulty = stored.difficulty
        return settings
    } catch {
        return DEFAULT_SETTINGS
    }
}

function saveSettings(settings) {
    try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
    } catch {}
}
const ROUND_SIZE_PER_PLAYER = 10
// Background gradients (dark -> mid -> light); the first one is the starting background and a
// new one is picked for every turn. None is orange, which marks player 2's turn.
const BACKGROUNDS = [
    ['#1e3c72', '#4facfe', '#a1e3ff'],
    ['#2d6a4f', '#52b788', '#b7e4c7'],
    ['#5a2d82', '#9b6fd0', '#d9c2f0'],
    ['#0f5e63', '#3bb0a8', '#b5e8e0'],
    ['#8c1f55', '#d95c95', '#f5c0d8'],
]
const PLAYER2_BACKGROUND = ['#b23a00', '#ff8c1a', '#ffd08a']

function pickBackground(previous) {
    const pool = BACKGROUNDS.filter(background => background !== previous)
    return pool[Math.floor(Math.random() * pool.length)]
}

function MultiplicationGame({ onExit }) {
    const [phase, setPhase] = useState('settings')
    const [settings, setSettings] = useState(readSettings)
    const [question, setQuestion] = useState(null)
    const [chosenIndex, setChosenIndex] = useState(null)
    const [history, setHistory] = useState([])
    const [muted, setMuted] = useState(readMuted)
    const [turnBackground, setTurnBackground] = useState(BACKGROUNDS[0])
    const lockedRef = useRef(false)
    const timerRef = useRef(null)
    // Operation keys used in the previous and the current round (all players), oldest first.
    const usedRef = useRef({ previous: [], current: [] })

    const roundSize = settings.players * ROUND_SIZE_PER_PLAYER
    const answeredTurns = chosenIndex !== null ? history.length - 1 : history.length
    const currentPlayer = answeredTurns % settings.players

    useEffect(() => () => clearTimeout(timerRef.current), [])

    function toggleMuted() {
        const next = !muted
        try {
            localStorage.setItem(MUTED_STORAGE_KEY, next ? '1' : '0')
        } catch {}
        if (next) window.speechSynthesis?.cancel()
        setMuted(next)
    }

    // Draws a question whose operation (6 × 7 is the same as 7 × 6) was not used in this
    // round or in the previous one, by either player, and remembers it.
    const drawQuestion = useCallback(() => {
        const used = usedRef.current
        const next = generateQuestion(settings, [...used.previous, ...used.current])
        used.current.push(questionKey(next))
        return next
    }, [settings])

    function startGame() {
        saveSettings(settings)
        usedRef.current = { previous: [], current: [] }
        setHistory([])
        setChosenIndex(null)
        setQuestion(drawQuestion())
        lockedRef.current = false
        setPhase('play')
    }

    const continueRound = useCallback(() => {
        usedRef.current = { previous: usedRef.current.current, current: [] }
        setTurnBackground(pickBackground)
        setHistory([])
        setChosenIndex(null)
        setQuestion(drawQuestion())
        lockedRef.current = false
        setPhase('play')
    }, [drawQuestion])

    const answer = useCallback(index => {
        if (lockedRef.current || !question) return
        lockedRef.current = true
        const correct = index === question.correctIndex
        const roundFinished = history.length + 1 >= roundSize
        setChosenIndex(index)
        setHistory(h => [...h, correct])
        if (!muted && correct) {
            speakWord(`${question.a} razy ${question.b} to ${question.correct}`, { lang: 'pl-PL' })
        } else if (!muted) {
            playGentleWrong()
        }
        timerRef.current = setTimeout(() => {
            setChosenIndex(null)
            if (roundFinished) {
                setPhase('summary')
                return
            }
            setTurnBackground(pickBackground)
            setQuestion(drawQuestion())
            lockedRef.current = false
        }, muted ? NEXT_QUESTION_DELAY_MUTED : NEXT_QUESTION_DELAY)
    }, [question, drawQuestion, history.length, roundSize, muted])

    useEffect(() => {
        function handleKey(e) {
            if (e.key === 'Escape') {
                onExit?.()
                return
            }
            if (phase === 'summary') {
                if (e.key === 'Enter') {
                    e.preventDefault()
                    continueRound()
                }
                return
            }
            if (phase !== 'play') return
            if (e.key.length !== 1) return
            const index = e.key.toLowerCase().charCodeAt(0) - 'a'.charCodeAt(0)
            if (index >= 0 && index < settings.answerCount) {
                answer(index)
            }
        }
        window.addEventListener('keydown', handleKey)
        return () => window.removeEventListener('keydown', handleKey)
    }, [phase, settings.answerCount, answer, continueRound, onExit])

    const player2Turn = phase === 'play' && settings.players > 1 && currentPlayer === 1
    const background = player2Turn ? PLAYER2_BACKGROUND : turnBackground

    return (
        <div
            className="multiplication-container"
            style={{
                '--multiplication-from': background[0],
                '--multiplication-mid': background[1],
                '--multiplication-to': background[2],
            }}
        >
            <BackButton onClick={onExit} />
            <MuteButton muted={muted} onToggle={toggleMuted} />
            {phase === 'settings' ? (
                <SettingsScreen settings={settings} onChange={setSettings} onStart={startGame} />
            ) : (
                <div className="multiplication-content multiplication-play">
                    {phase === 'summary' ? (
                        <RoundSummary history={history} players={settings.players} roundSize={roundSize} onContinue={continueRound} />
                    ) : (
                        <>
                            {settings.players > 1 && <p className="turn-label">Gracz {currentPlayer + 1}</p>}
                            {question && <Question question={question} chosenIndex={chosenIndex} onAnswer={answer} />}
                            {question && chosenIndex !== null && <FaceFeedback correct={chosenIndex === question.correctIndex} />}
                        </>
                    )}
                    <HistoryBar history={history} players={settings.players} roundSize={roundSize} currentPlayer={phase === 'play' ? currentPlayer : -1} />
                </div>
            )}
        </div>
    )
}

export default MultiplicationGame
