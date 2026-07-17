import { useEffect, useRef, useState } from 'react'
import $ from 'jquery'
import './App.css'

const GAME_WIDTH = 360
const GAME_HEIGHT = 640

const BRICK_ROWS = 6
const BRICK_COLS = 7
const BRICK_HEIGHT = 18
const BRICK_GAP = 4
const BRICK_TOP_OFFSET = 56
const BRICK_SIDE_OFFSET = 8
const BRICK_WIDTH =
  (GAME_WIDTH - BRICK_SIDE_OFFSET * 2 - BRICK_GAP * (BRICK_COLS - 1)) / BRICK_COLS

const PADDLE_WIDTH = 76
const PADDLE_HEIGHT = 12
const PADDLE_BOTTOM_MARGIN = 130
const PADDLE_Y = GAME_HEIGHT - PADDLE_BOTTOM_MARGIN

const BALL_RADIUS = 6
const BASE_BALL_SPEED = 4.4
const MAX_BALL_VX = BASE_BALL_SPEED * 2.2

// Paddle bounce zones, as fractions of the paddle's half-width from center.
const STRONG_ZONE = 0.3
const WEAK_ZONE = 0.1
const STRONG_IMPULSE = 3.2
const WEAK_IMPULSE = 1.4

const WIN_TIME_TARGET_SECONDS = 180

const BRICK_COLORS = ['#ff5e6c', '#ff9f4e', '#ffd93d', '#8ce99a', '#4fd1c5', '#7b9dff']

type Brick = { x: number; y: number; color: string; alive: boolean }
type GameStatus = 'ready' | 'playing' | 'won' | 'lost'

type GameState = {
  paddleX: number
  ballX: number
  ballY: number
  ballVX: number
  ballVY: number
  bricks: Brick[]
  score: number
  lives: number
  status: GameStatus
  consecutiveHits: number
  startTime: number
}

function buildBricks(): Brick[] {
  const bricks: Brick[] = []
  for (let row = 0; row < BRICK_ROWS; row++) {
    for (let col = 0; col < BRICK_COLS; col++) {
      bricks.push({
        x: BRICK_SIDE_OFFSET + col * (BRICK_WIDTH + BRICK_GAP),
        y: BRICK_TOP_OFFSET + row * (BRICK_HEIGHT + BRICK_GAP),
        color: BRICK_COLORS[row % BRICK_COLORS.length],
        alive: true,
      })
    }
  }
  return bricks
}

function createInitialState(): GameState {
  return {
    paddleX: GAME_WIDTH / 2 - PADDLE_WIDTH / 2,
    ballX: GAME_WIDTH / 2,
    ballY: PADDLE_Y - BALL_RADIUS - 2,
    ballVX: BASE_BALL_SPEED * 0.6,
    ballVY: -BASE_BALL_SPEED,
    bricks: buildBricks(),
    score: 0,
    lives: 3,
    status: 'ready',
    consecutiveHits: 0,
    startTime: 0,
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const scoreRef = useRef<HTMLSpanElement | null>(null)
  const stateRef = useRef<GameState>(createInitialState())
  const frameRef = useRef<number>(0)

  const [status, setStatus] = useState<GameStatus>('ready')
  const [score, setScore] = useState(0)
  const [lives, setLives] = useState(3)

  const resetBallAndPaddle = (state: GameState) => {
    state.paddleX = GAME_WIDTH / 2 - PADDLE_WIDTH / 2
    state.ballX = GAME_WIDTH / 2
    state.ballY = PADDLE_Y - BALL_RADIUS - 2
    const direction = Math.random() > 0.5 ? 1 : -1
    state.ballVX = BASE_BALL_SPEED * 0.6 * direction
    state.ballVY = -BASE_BALL_SPEED
  }

  const startGame = () => {
    stateRef.current = createInitialState()
    stateRef.current.status = 'playing'
    stateRef.current.startTime = performance.now()
    setStatus('playing')
    setScore(0)
    setLives(3)
  }

  // Pointer / touch control for the paddle, wired up with jQuery.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const $canvas = $(canvas)

    const movePaddleToClientX = (clientX: number) => {
      const rect = canvas.getBoundingClientRect()
      const scale = GAME_WIDTH / rect.width
      const localX = (clientX - rect.left) * scale
      const state = stateRef.current
      state.paddleX = clamp(localX - PADDLE_WIDTH / 2, 0, GAME_WIDTH - PADDLE_WIDTH)
    }

    const onTouchMove = (event: JQuery.TouchMoveEvent) => {
      event.preventDefault()
      const touch = event.originalEvent?.touches[0]
      if (touch) movePaddleToClientX(touch.clientX)
    }

    const onTouchStart = (event: JQuery.TouchStartEvent) => {
      const touch = event.originalEvent?.touches[0]
      if (touch) movePaddleToClientX(touch.clientX)
    }

    const onMouseMove = (event: JQuery.MouseMoveEvent) => {
      if (event.buttons !== 1) return
      movePaddleToClientX(event.clientX)
    }
    const onMouseDown = (event: JQuery.MouseDownEvent) => {
      movePaddleToClientX(event.clientX)
    }

    $canvas.on('touchstart', onTouchStart)
    $canvas.on('touchmove', onTouchMove)
    $canvas.on('mousedown', onMouseDown)
    $canvas.on('mousemove', onMouseMove)

    return () => {
      $canvas.off('touchstart', onTouchStart)
      $canvas.off('touchmove', onTouchMove)
      $canvas.off('mousedown', onMouseDown)
      $canvas.off('mousemove', onMouseMove)
    }
  }, [])

  // Flash the score display via jQuery whenever the score changes.
  useEffect(() => {
    if (!scoreRef.current) return
    const $score = $(scoreRef.current)
    $score.addClass('score-pop')
    const timer = window.setTimeout(() => $score.removeClass('score-pop'), 180)
    return () => window.clearTimeout(timer)
  }, [score])

  // Main game loop.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = GAME_WIDTH * dpr
    canvas.height = GAME_HEIGHT * dpr
    ctx.scale(dpr, dpr)

    const draw = (state: GameState) => {
      ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

      ctx.fillStyle = '#0f1224'
      ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

      for (const brick of state.bricks) {
        if (!brick.alive) continue
        ctx.fillStyle = brick.color
        ctx.beginPath()
        ctx.roundRect(brick.x, brick.y, BRICK_WIDTH, BRICK_HEIGHT, 3)
        ctx.fill()
      }

      ctx.fillStyle = '#f5f7ff'
      ctx.beginPath()
      ctx.roundRect(state.paddleX, PADDLE_Y, PADDLE_WIDTH, PADDLE_HEIGHT, 6)
      ctx.fill()

      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(state.ballX, state.ballY, BALL_RADIUS, 0, Math.PI * 2)
      ctx.fill()
    }

    const step = () => {
      const state = stateRef.current

      if (state.status !== 'playing') {
        draw(state)
        frameRef.current = requestAnimationFrame(step)
        return
      }

      state.ballX += state.ballVX
      state.ballY += state.ballVY

      // walls
      if (state.ballX - BALL_RADIUS <= 0) {
        state.ballX = BALL_RADIUS
        state.ballVX *= -1
      } else if (state.ballX + BALL_RADIUS >= GAME_WIDTH) {
        state.ballX = GAME_WIDTH - BALL_RADIUS
        state.ballVX *= -1
      }
      if (state.ballY - BALL_RADIUS <= 0) {
        state.ballY = BALL_RADIUS
        state.ballVY *= -1
      }

      // paddle collision
      if (
        state.ballVY > 0 &&
        state.ballY + BALL_RADIUS >= PADDLE_Y &&
        state.ballY - BALL_RADIUS <= PADDLE_Y + PADDLE_HEIGHT &&
        state.ballX >= state.paddleX - BALL_RADIUS &&
        state.ballX <= state.paddleX + PADDLE_WIDTH + BALL_RADIUS
      ) {
        const hitPos = (state.ballX - state.paddleX) / PADDLE_WIDTH - 0.5 // -0.5..0.5
        let impulse = 0
        if (hitPos <= -STRONG_ZONE) impulse = -STRONG_IMPULSE
        else if (hitPos <= -WEAK_ZONE) impulse = -WEAK_IMPULSE
        else if (hitPos < WEAK_ZONE) impulse = 0
        else if (hitPos < STRONG_ZONE) impulse = WEAK_IMPULSE
        else impulse = STRONG_IMPULSE

        state.ballVX = clamp(state.ballVX + impulse, -MAX_BALL_VX, MAX_BALL_VX)
        state.ballVY = -Math.abs(state.ballVY)
        state.ballY = PADDLE_Y - BALL_RADIUS
        state.consecutiveHits = 0
      }

      // brick collisions (one per frame)
      for (const brick of state.bricks) {
        if (!brick.alive) continue
        const closestX = clamp(state.ballX, brick.x, brick.x + BRICK_WIDTH)
        const closestY = clamp(state.ballY, brick.y, brick.y + BRICK_HEIGHT)
        const dx = state.ballX - closestX
        const dy = state.ballY - closestY
        if (dx * dx + dy * dy <= BALL_RADIUS * BALL_RADIUS) {
          brick.alive = false
          state.consecutiveHits += 1
          const comboBonus = 5 * (state.consecutiveHits - 1)
          state.score += 10 + comboBonus
          setScore(state.score)
          if (Math.abs(dx) > Math.abs(dy)) {
            state.ballVX *= -1
          } else {
            state.ballVY *= -1
          }
          if (state.bricks.every((b) => !b.alive)) {
            const timeInSeconds = (performance.now() - state.startTime) / 1000
            const timeBonus = Math.round(Math.abs(WIN_TIME_TARGET_SECONDS - timeInSeconds))
            state.score += timeBonus
            setScore(state.score)
            state.status = 'won'
            setStatus('won')
          }
          break
        }
      }

      // ball falls below paddle
      if (state.ballY - BALL_RADIUS > GAME_HEIGHT) {
        state.lives -= 1
        setLives(state.lives)
        if (state.lives <= 0) {
          state.status = 'lost'
          setStatus('lost')
        } else {
          resetBallAndPaddle(state)
        }
      }

      draw(state)
      frameRef.current = requestAnimationFrame(step)
    }

    frameRef.current = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frameRef.current)
  }, [])

  return (
    <div className="game-shell">
      <div className="game-frame">
        <div className="hud">
          <div className="hud-score">
            SCORE&nbsp;
            <span ref={scoreRef}>{score}</span>
          </div>
          <div className="hud-lives">
            {Array.from({ length: lives }).map((_, i) => (
              <span key={i} className="life-dot" />
            ))}
          </div>
        </div>
        <canvas
          ref={canvasRef}
          className="game-canvas"
          style={{ aspectRatio: `${GAME_WIDTH} / ${GAME_HEIGHT}` }}
        />
        {status !== 'playing' && (
          <div className="overlay">
            {status === 'ready' && (
              <>
                <h1>Block Breaker</h1>
                <p>Drag your finger to move the paddle.</p>
              </>
            )}
            {status === 'won' && (
              <>
                <h1>You Win!</h1>
                <p>Final score: {score}</p>
              </>
            )}
            {status === 'lost' && (
              <>
                <h1>Game Over</h1>
                <p>Final score: {score}</p>
              </>
            )}
            <button onClick={startGame}>
              {status === 'ready' ? 'Tap to Start' : 'Play Again'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
