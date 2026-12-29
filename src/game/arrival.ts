// Presentation time only. The client never advances the battle clock during the entrance.
const ease = (n: number) => {
  const x = Math.max(0, Math.min(1, n))
  return x*x*(3-2*x)
}
export function arrivalFrame(t: number) {
  return {
    subtitle: ease(t/.18)*(1-ease((t-.53)/.22)),
    shadow: 1-ease((t-.62)/.38),
    gauge: ease((t-.26)/.44),
    health: ease((t-.22)/.17),
    body: ease((t-.63)/.35),
  }
}

export function arrivalTitle(wave: number) {
  const [name, line] = wave === 20 ? ['星葬女皇', '群星已死，唯余永夜']
    : wave === 3 ? ['庭主幻影', '月影初现'] : ['月蚀庭主', '月蚀将至，庭门已闭']
  return `<div class="arrival" role="status"><small>第 ${wave} 波</small><strong>${name}</strong><span>${line}</span></div>`
}

export class Arrival {
  progress = 0
  private duration: number
  private field: HTMLElement
  private bar: HTMLElement
  constructor(field: HTMLElement, wave: number, reduced: boolean) {
    this.duration = reduced ? 1300 : wave === 20 ? 3550 : 2950
    this.field = field
    this.bar = field.querySelector('.royal-health')!
    field.insertAdjacentHTML('beforeend', arrivalTitle(wave))
    field.classList.add('summoning')
    this.advance(0)
  }
  advance(elapsed: number) {
    this.progress = Math.min(1, this.progress + Math.max(0,elapsed)/this.duration)
    const f = arrivalFrame(this.progress)
    const s = this.field.style
    if (this.progress >= 1) {
      this.field.classList.remove('summoning')
      this.field.querySelector('.arrival')?.remove()
      for (const key of ['--subtitle','--veil','--bar']) s.removeProperty(key)
      this.bar.style.setProperty('--remaining', '100%')
      return true
    }
    s.setProperty('--subtitle', String(f.subtitle))
    s.setProperty('--veil', String(f.shadow))
    s.setProperty('--bar', String(f.health))
    this.bar.style.setProperty('--remaining', f.gauge*100 + '%')
    return false
  }
}
