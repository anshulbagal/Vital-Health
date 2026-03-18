import { useState, useEffect, useRef, useCallback } from 'react'

// ── STEP DETECTION CONFIG ──────────────────────────────────────
const STEP_THRESHOLD     = 1.2   // magnitude spike above baseline to count as step
const MIN_STEP_INTERVAL  = 300   // ms minimum between two steps (avoid double count)
const LOW_PASS_ALPHA     = 0.15  // smoothing factor (0=heavy smooth, 1=no smooth)
const GRAVITY            = 9.81  // m/s² (normalize raw values)

export function useSensors() {
  // ── Permission states ─────────────────────────────────────
  const [permissions, setPermissions] = useState({
    camera:     'idle',   // idle | granted | denied | unsupported
    microphone: 'idle',
    motion:     'idle',
  })

  // ── Live sensor data ──────────────────────────────────────
  const [accel, setAccel]         = useState({ x: 0, y: 0, z: 0, magnitude: 0 })
  const [gyro,  setGyro]          = useState({ alpha: 0, beta: 0, gamma: 0 })
  const [steps, setSteps]         = useState(0)
  const [motionHistory, setMotionHistory] = useState([]) // last 50 magnitude readings

  // ── Camera / Mic stream ───────────────────────────────────
  const [mediaStream, setMediaStream] = useState(null)

  // ── Internal refs ─────────────────────────────────────────
  const stepRef         = useRef({ count: 0, lastTime: 0, filtered: 1.0 })
  const motionActive    = useRef(false)
  const motionHandlerRef = useRef(null)
  const orientHandlerRef = useRef(null)

  // ──────────────────────────────────────────────────────────
  // REQUEST CAMERA + MICROPHONE
  // ──────────────────────────────────────────────────────────
  const requestCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      setMediaStream(stream)
      setPermissions(p => ({ ...p, camera: 'granted', microphone: 'granted' }))
      return stream
    } catch (err) {
      const denied = err.name === 'NotAllowedError'
      setPermissions(p => ({
        ...p,
        camera:     denied ? 'denied' : 'unsupported',
        microphone: denied ? 'denied' : 'unsupported',
      }))
      return null
    }
  }, [])

  const stopCamera = useCallback(() => {
    mediaStream?.getTracks().forEach(t => t.stop())
    setMediaStream(null)
    setPermissions(p => ({ ...p, camera: 'idle', microphone: 'idle' }))
  }, [mediaStream])

  // ──────────────────────────────────────────────────────────
  // STEP DETECTION — Peak counting on accelerometer magnitude
  // Algorithm:
  //   1. Compute magnitude = √(x²+y²+z²) / g  (normalised)
  //   2. Low-pass filter to remove vibration noise
  //   3. Detect rising edge above threshold with cooldown
  // ──────────────────────────────────────────────────────────
  const detectStep = useCallback((rawMag) => {
    const ref = stepRef.current
    const now = Date.now()

    // Low-pass filter
    ref.filtered = LOW_PASS_ALPHA * rawMag + (1 - LOW_PASS_ALPHA) * ref.filtered

    // Peak detection
    if (
      ref.filtered > (1.0 + STEP_THRESHOLD) &&
      now - ref.lastTime > MIN_STEP_INTERVAL
    ) {
      ref.count++
      ref.lastTime = now
      setSteps(ref.count)
    }
  }, [])

  // ──────────────────────────────────────────────────────────
  // REQUEST MOTION SENSORS (Accelerometer + Gyroscope)
  // iOS 13+ requires explicit permission via requestPermission()
  // Android Chrome works without any prompt
  // ──────────────────────────────────────────────────────────
  const requestMotion = useCallback(async () => {
    if (typeof window === 'undefined') return false

    // Check if DeviceMotionEvent exists
    if (!window.DeviceMotionEvent) {
      setPermissions(p => ({ ...p, motion: 'unsupported' }))
      return false
    }

    // iOS 13+ needs explicit permission request
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const result = await DeviceMotionEvent.requestPermission()
        if (result !== 'granted') {
          setPermissions(p => ({ ...p, motion: 'denied' }))
          return false
        }
      } catch {
        setPermissions(p => ({ ...p, motion: 'denied' }))
        return false
      }
    }

    // Attach accelerometer listener
    const motionHandler = (event) => {
      const acc = event.accelerationIncludingGravity || event.acceleration
      if (!acc) return

      const x   = (acc.x || 0)
      const y   = (acc.y || 0)
      const z   = (acc.z || 0)
      const mag = Math.sqrt(x * x + y * y + z * z) / GRAVITY

      setAccel({ x: +x.toFixed(3), y: +y.toFixed(3), z: +z.toFixed(3), magnitude: +mag.toFixed(3) })
      setMotionHistory(prev => [...prev.slice(-49), +mag.toFixed(3)])
      detectStep(mag)
    }

    // Attach gyroscope listener
    const orientHandler = (event) => {
      setGyro({
        alpha: +(event.alpha || 0).toFixed(1),
        beta:  +(event.beta  || 0).toFixed(1),
        gamma: +(event.gamma || 0).toFixed(1),
      })
    }

    window.addEventListener('devicemotion',      motionHandler, true)
    window.addEventListener('deviceorientation', orientHandler, true)
    motionHandlerRef.current = motionHandler
    orientHandlerRef.current = orientHandler
    motionActive.current = true

    setPermissions(p => ({ ...p, motion: 'granted' }))
    return true
  }, [detectStep])

  const stopMotion = useCallback(() => {
    if (motionHandlerRef.current) window.removeEventListener('devicemotion',      motionHandlerRef.current, true)
    if (orientHandlerRef.current) window.removeEventListener('deviceorientation', orientHandlerRef.current, true)
    motionActive.current = false
    setPermissions(p => ({ ...p, motion: 'idle' }))
    setAccel({ x: 0, y: 0, z: 0, magnitude: 0 })
    setGyro({ alpha: 0, beta: 0, gamma: 0 })
    setMotionHistory([])
  }, [])

  const resetSteps = useCallback(() => {
    stepRef.current.count    = 0
    stepRef.current.lastTime = 0
    setSteps(0)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera()
      stopMotion()
    }
  }, []) // eslint-disable-line

  // ── Snapshot for sending to Flask ─────────────────────────
  const getSensorSnapshot = useCallback(() => ({
    accel:         { ...accel },
    gyro:          { ...gyro },
    steps,
    motionHistory: [...motionHistory],
    timestamp:     new Date().toISOString(),
  }), [accel, gyro, steps, motionHistory])

  return {
    permissions,
    // Camera / Mic
    mediaStream,
    requestCamera,
    stopCamera,
    // Motion
    accel,
    gyro,
    steps,
    motionHistory,
    requestMotion,
    stopMotion,
    resetSteps,
    // Utility
    getSensorSnapshot,
  }
}
