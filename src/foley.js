// Short, non-musical foley synthesized from filtered noise.
export class Foley {
  constructor() {
    this.enabled = true
  }
  unlock() {
    if (!this.enabled || !window.AudioContext) return
    try {
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext())
        const data = (this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.55, ctx.sampleRate))
        const pcm = data.getChannelData(0)
        for (let i = 0; i < pcm.length; i++) pcm[i] = Math.random() * 2 - 1
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    } catch {
      this.enabled = false
    }
  }
  play(type) {
    const ctx = this.ctx
    if (!this.enabled || !ctx || ctx.state !== 'running') return
    const noise = (at, dur, center, level, bandwidth = 1, fall = 1) => {
      const t = at + ctx.currentTime
      const src = ctx.createBufferSource(),
        b = ctx.createBiquadFilter(),
        env = ctx.createGain()
      src.buffer = this.noise
      b.type = 'bandpass'
      b.Q.value = bandwidth
      b.frequency.setValueAtTime(center, t)
      b.frequency.exponentialRampToValueAtTime(center * fall, t + dur)
      env.gain.setValueAtTime(0.00001, t)
      env.gain.linearRampToValueAtTime(level, t + 0.005)
      env.gain.exponentialRampToValueAtTime(0.00001, t + dur)
      src.connect(b)
      b.connect(env)
      env.connect(ctx.destination)
      src.start(t, Math.random() * 0.04)
      src.stop(t + dur + 0.01)
    }
    if (type === 'step') noise(0, 0.11, 310 + Math.random() * 80, 0.09, 0.45, 0.38)
    else if (type === 'splash') {
      noise(0, 0.45, 2500, 0.085, 0.6, 0.55)
      for (let i = 0; i < 6; i++)
        noise(0.008 + Math.random() * 0.18, 0.09, 350 + Math.random() * 660, 0.12, 2, 1.8)
    } else if (type === 'stone' || type === 'cash') {
      noise(0, 0.11, 340, 0.26, 0.8, 0.4)
      noise(0.008, 0.17, 4350, 0.12, 1.8, 0.5)
      if (type === 'cash') noise(0.055, 0.12, 5800, 0.08, 0.6)
    } else if (type === 'dig' || type === 'chop' || type === 'door') {
      noise(0, 0.15, 270, 0.39, 0.61, 0.56)
      noise(0.019, 0.21, 1200, 0.12, 0.55, 0.26)
    } else if (type === 'pick' || type === 'plant' || type === 'heart' || type === 'reward') {
      noise(0, 0.18, 480, 0.32, 1.62, 2.7)
      noise(0.014, 0.1, 1850, 0.09, 0.5, 0.38)
    } else if (type === 'no') noise(0, 0.16, 290, 0.19, 0.9, 0.27)
    else noise(0, 0.075, 880, 0.21, 1, 0.5)
  }
}
