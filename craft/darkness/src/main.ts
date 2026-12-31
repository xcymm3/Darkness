import Phaser from 'phaser';
import { getPlatformService } from './skill-modules/platform-services/platform-service.mjs';
import { LeaderboardManager } from './skill-modules/platform-services/leaderboard.mjs';
import { createWaveCounter } from './waveCounter';
import { createSurvivalBoard } from './survivalBoard';
import { connectPreview } from './platform';
import { LoadScene } from './scenes/LoadScene';
import { PlayScene } from './scenes/PlayScene';
import './style.css';
import './game/game.css';

import settings from '../configs/game.json';
import { initUiStage } from './display/ui-stage';
import { computeLogicalSize } from './display/viewport';
import type { LogicalSize } from './display/viewport';

// The LAN probe registers before game modules load.
const perf = (globalThis as typeof globalThis & {
  __MPERF__?: { trackRenderer?: () => { frame(): void; ready(): void } };
}).__MPERF__?.trackRenderer?.();

const container = document.querySelector<HTMLDivElement>('#game')!;
const initial: LogicalSize = computeLogicalSize(container.clientWidth, container.clientHeight);
const ui = initUiStage(container);

const platform = getPlatformService({ initTimeoutMs: 20000 });
void platform.init();
const waveCounter = createWaveCounter(platform, LeaderboardManager);
const survivalBoard = createSurvivalBoard(platform, LeaderboardManager);

const game = new Phaser.Game({
  type: Phaser.CANVAS,
  backgroundColor: settings.background,
  parent: 'game',
  banner: false,
  input: { keyboard: false, mouse: false, touch: false, gamepad: false },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: initial.logicW,
    height: initial.logicH,
  },
  render: {
    // LoadScene uses the DOM loader. PlayScene draws into #stage in #ui-root.
    // Phaser still drives the scene clock and preview hooks, but the opaque
    // game layer covers its empty backing surface throughout play.
    clearBeforeRender: false,
    preserveDrawingBuffer: true,
  },
  physics: {
    default: 'arcade',
  },
  scene: [LoadScene],
  callbacks: {
    preBoot: (game) => {
      game.registry.set('platform', platform);
      game.registry.set('waveCounter', waveCounter);
      game.registry.set('survivalBoard', survivalBoard);
      game.events.once(Phaser.Core.Events.DESTROY, () => {
        waveCounter.dispose();
        survivalBoard.dispose();
        platform.dispose();
      });
      game.scene.add('PlayScene', PlayScene, false);
    },
    postBoot: (booted) => {
      const canvas = booted.canvas;
      if (!canvas) throw new Error('Phaser 未创建画布');
      const preview = connectPreview(canvas, { uiRoot: '#ui-root' });
      let marked = false;
      booted.registry.set('markPreviewReady', () => {
        if (marked) return;
        marked = true;
        preview.markReady();
        perf?.ready();
      });
      booted.events.on(Phaser.Core.Events.POST_RENDER, () => {
        perf?.frame();
        preview.afterRender();
      });
      let frames = 0;
      booted.events.on(Phaser.Core.Events.POST_RENDER, () => {
        if (booted.scene.isActive("PlayScene") && booted.registry.has("darknessSnapshot")) frames++;
      });
      Object.assign(globalThis, { __GAME_PROBE__: { snapshot() {
        const inspect = booted.registry.get("darknessSnapshot");
        return { engine: "js", frameCount: frames,
          ready: frames > 0 && !!inspect && booted.scene.isActive("PlayScene"),
          game: inspect?.() ?? { phase: "loading" } };
      }}});
      if (import.meta.hot) {
        import.meta.hot.dispose(() => {
          preview.dispose();
          ui.dispose();
          booted.destroy(true);
        });
      }
    },
  },
});

function applyViewSize(): void {
  const vw = container.clientWidth;
  const vh = container.clientHeight;
  if (!(vw > 0) || !(vh > 0)) return;
  const next = computeLogicalSize(vw, vh);
  if (
    Math.abs(game.scale.width - next.logicW) > 0.5 ||
    Math.abs(game.scale.height - next.logicH) > 0.5
  ) {
    game.scale.setGameSize(next.logicW, next.logicH);
  }
  ui.apply(vw, vh);
}

new ResizeObserver(applyViewSize).observe(container);
applyViewSize();
game.scale.on(Phaser.Scale.Events.RESIZE, () => ui.applyFromContainer());
