import Phaser from 'phaser'
import { getUiStage } from '../display/ui-stage'
import { assetUrl } from './LoadScene'
import { VERSION } from '../game/version'
import { MAX_HP } from '../game/battle'
import { departureHealth } from '../game/state'
import { CloudClient } from '../CloudClient'
import { artNames } from '../game/paint'
import type { Battle } from '../game/battle'
import type { createWaveCounter } from '../waveCounter'
import type { createSurvivalBoard } from '../survivalBoard'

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
    const counter: ReturnType<typeof createWaveCounter> = this.registry.get('waveCounter')
    const board: ReturnType<typeof createSurvivalBoard> = this.registry.get('survivalBoard')
    class CraftClient extends CloudClient {
      override mountBattle() {
        super.mountBattle()
        if (!this.testing && this.world) {
          counter.enter(this.world)
          board.enter(this.world.run.id)
        }
      }

      // Client invokes this only after the battle result is committed, including the last boss.
      override finishScene(battle: Battle) {
        if (!this.testing) counter.committed(battle)
        super.finishScene(battle)
      }
    }
    const game = new CraftClient(host, art, assetUrl)
    game.leaderboard = board
    // Phaser revokes the loader's blob URLs after decoding. CSS needs durable addresses.
    for (const key of ['garden', 'hero', 'crest', 'boosts', 'gear'])
      host.style.setProperty('--' + key, 'url("' + assetUrl(key) + '")')
    void game.connect(this.registry.get('platform'))
    this.registry.set('darknessSnapshot', () => ({
      version: VERSION,
      lesson: game.lesson?.step ?? null,
      phase: game.page,
      wave: game.world?.wave ?? (game.run?.done ?? 0) + 1,
      hp: game.world?.hp ?? (game.run ? departureHealth(game.run) : MAX_HP),
      time: game.world?.time ?? 0,
      enemies: game.world?.mobs.length ?? 0,
      paused: game.paused,
      kills: game.world?.report.kills ?? 0,
      gold: game.run?.gold ?? 0,
      crystal: game.profile.crystal,
    }))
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
