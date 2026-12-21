import Phaser from 'phaser'
import { getUiStage } from '../display/ui-stage'
import { assetUrl } from './LoadScene'
import { VERSION } from '../game/version'
import { MAX_HP } from '../game/battle'
import { Client } from '../game/client'
import { artNames } from '../game/paint'

export class PlayScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PlayScene' })
  }
  create() {
    const host = document.createElement('div')
    Object.assign(host.style, { position: 'absolute', inset: '0', pointerEvents: 'auto' })
    getUiStage().root.append(host)
    const art = Object.fromEntries(
      artNames.map((key) => [key, this.textures.get(key).getSourceImage() as HTMLImageElement]),
    )
    const game = new Client(host, art)
    // Phaser revokes the loader's blob URLs after decoding. CSS needs durable addresses.
    for (const key of ['garden', 'hero', 'crest', 'boosts', 'gear'])
      host.style.setProperty('--' + key, 'url("' + assetUrl(key) + '")')
    void game.load().then(() => {
      this.registry.set('darknessSnapshot', () => ({
        version: VERSION,
        lesson: game.lesson?.step ?? null,
        phase: game.page,
        wave: game.world?.wave ?? (game.run?.done ?? 0) + 1,
        hp: game.world?.hp ?? MAX_HP,
        time: game.world?.time ?? 0,
        enemies: game.world?.mobs.length ?? 0,
        paused: game.paused,
        kills: game.world?.report.kills ?? 0,
        gold: game.run?.gold ?? 0,
        crystal: game.profile.crystal,
      }))
    })
    const frame = () => game.frame(performance.now())
    this.events.on(Phaser.Scenes.Events.UPDATE, frame)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.UPDATE, frame)
      this.registry.remove('darknessSnapshot')
      game.dispose()
      host.remove()
    })
  }
}
