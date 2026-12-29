import type { Profile, Report } from './state.ts'

type Feat = [id: string, title: string, detail: string, test: (r: Report) => boolean]
export const achievements: Feat[] = [
  ['seed', '微光', '守住第一波', r => r.done >= 1],
  ['thorn', '穿越荆棘', '守住第五波', r => r.done >= 5],
  ['moon', '碎月', '击败第十波月蚀庭主', r => r.done >= 10],
  ['night', '深夜来客', '守住第十五波', r => r.done >= 15],
  ['empress', '星落之时', '击败第二十波星葬女皇', r => r.done >= 20 && r.end === '胜利'],
  ['dawn', '永夜破晓', '在难度 5 取得胜利', r => r.mode === 'campaign' && r.difficulty === 5 && r.end === '胜利'],
  ['hunt', '百兽退散', '一局击杀 100 只怪物', r => r.waves.reduce((n,w) => n + w.kills + (w.children ?? 0), 0) >= 100],
  ['chest', '寻宝者', '一局打开 6 个宝箱', r => r.waves.reduce((n,w) => n + w.boxes, 0) >= 6],
  ['spell', '一击千钧', '单次造成至少 1000 点伤害', r => r.waves.some(w => w.best >= 1000)],
  ['gear', '全副武装', '结算时装备栏已满', r => r.gear.length === 6],
  ['cards', '占星师', '一局获得 5 项塔罗强化', r => r.cards.length >= 5],
  ['six', '六星同辉', '一波内六个出战位都造成伤害', r => r.waves.some(w => w.damage?.filter(n => n > 0).length === 6)],
]

// Only called inside the same settlement transaction as rewards and history.
export function unlockAchievements(p: Profile, report: Report) {
  const known = new Set(p.achievements)
  const gained = achievements.filter(([id,,,test]) => !known.has(id) && test(report)).map(([id]) => id)
  if (gained.length) {
    p.achievements = [...known, ...gained]
    report.unlocked = gained
  }
}
