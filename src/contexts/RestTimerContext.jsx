import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { formatSeconds } from '../lib/dates'
import Icon from '../components/Icon'

const RestTimerContext = createContext(null)

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const osc = ctx.createOscillator()
    osc.frequency.value = 880
    osc.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.4)
  } catch {
    /* sem áudio disponível */
  }
}

export function RestTimerProvider({ children }) {
  const [timer, setTimer] = useState(null) // { label, total, endsAt }
  const [remaining, setRemaining] = useState(0)
  const intervalRef = useRef(null)

  useEffect(() => {
    clearInterval(intervalRef.current)
    if (!timer) return
    const tick = () => {
      const left = Math.max(0, Math.round((timer.endsAt - Date.now()) / 1000))
      setRemaining(left)
      if (left === 0) {
        clearInterval(intervalRef.current)
        navigator.vibrate?.([300, 150, 300])
        beep()
      }
    }
    tick()
    intervalRef.current = setInterval(tick, 250)
    return () => clearInterval(intervalRef.current)
  }, [timer])

  function start(seconds, label = 'Descanso') {
    setTimer({ label, total: seconds, endsAt: Date.now() + seconds * 1000 })
  }

  function addTime(seconds) {
    setTimer((t) => t && { ...t, total: t.total + seconds, endsAt: Math.max(t.endsAt, Date.now()) + seconds * 1000 })
  }

  const progress = timer ? 1 - remaining / timer.total : 0

  return (
    <RestTimerContext.Provider value={{ start }}>
      {children}
      {timer && (
        <div className={`rest-timer ${remaining === 0 ? 'rest-timer--done' : ''}`} role="timer">
          <div className="rest-timer__bar" style={{ width: `${progress * 100}%` }} />
          <div className="rest-timer__content">
            <div>
              <div className="rest-timer__label">{remaining === 0 ? 'Bora pra próxima série!' : timer.label}</div>
              <div className="rest-timer__time">{formatSeconds(remaining)}</div>
            </div>
            <div className="rest-timer__actions">
              <button className="btn btn--ghost btn--sm" onClick={() => addTime(15)}>+15s</button>
              <button className="icon-btn" onClick={() => setTimer(null)} aria-label="Fechar cronômetro">
                <Icon name="close" />
              </button>
            </div>
          </div>
        </div>
      )}
    </RestTimerContext.Provider>
  )
}

export function useRestTimer() {
  return useContext(RestTimerContext)
}
