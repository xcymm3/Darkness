import Phaser from 'phaser';
import { resolveAssetUrl } from '../../runtime/lightgame/1.1.0/tools/assets.mjs';
import runtime from '../../game-runtime.json';
import assets from '../../configs/assets.json';

type LoadProbe = { state: 'loading' | 'idle'; progress: number };

export function slotUrl(name: string): string {
  return String((assets as Record<string, string>)[name] ?? '').trim();
}

export function assetUrl(key: string) {
  return resolveAssetUrl(slotUrl(key), { cdnBaseUrl: runtime.cdnBase, baseUrl: document.baseURI });
}

function probe(): LoadProbe {
  const g = globalThis as typeof globalThis & { __loadState?: LoadProbe };
  if (!g.__loadState) g.__loadState = { state: 'loading', progress: 0 };
  return g.__loadState;
}

function setProgress(ratio: number): void {
  const clamped = Math.min(1, Math.max(0, ratio));
  const shown = clamped < 1 ? Math.min(clamped, 0.99) : 1;
  probe().progress = shown;
  const percent = document.getElementById('loading-percent');
  const fill = document.getElementById('loading-bar-fill');
  if (percent) percent.textContent = `${Math.floor(shown * 100)}%`;
  if (fill) fill.style.width = `${shown * 100}%`;
}

function showLoading(): void {
  const root = document.getElementById('loading');
  if (root) {
    root.style.display = '';
    root.removeAttribute('aria-hidden');
  }
  probe().state = 'loading';
  setProgress(0);
}

function hideLoading(): void {
  const root = document.getElementById('loading');
  if (root) {
    root.style.display = 'none';
    root.setAttribute('aria-hidden', 'true');
  }
  probe().state = 'idle';
  setProgress(1);
}

export class LoadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LoadScene' });
  }

  create(): void {
    showLoading();
    this.events.once(Phaser.Scenes.Events.RENDER, () => {
      const mark = this.game.registry.get('markPreviewReady') as (() => void) | undefined;
      mark?.();
      this.enqueueAndStart();
    });
  }

  private enqueueAndStart(): void {
    const failed: string[] = [];
    this.load.on("loaderror", (file: Phaser.Loader.File) => failed.push(file.key));
    for (const key of Object.keys(assets)) {
      if (key.startsWith("dusk-")) continue; // Stream the active score on demand.
      if (key.endsWith("-rig")) this.load.json(key, assetUrl(key));
      else this.load.image(key, assetUrl(key));
    }
    this.load.on('progress', (ratio: number) => setProgress(Math.min(ratio, 0.99)));
    this.load.once('complete', () => {
      if (failed.length) {
        const label = document.querySelector(".loading-label");
        if (label) label.textContent = "素材加载失败，请刷新重试 · " + failed.join("、");
        return;
      }
      setProgress(1);
      this.enterPlay();
    });
    this.load.start();
  }

  private enterPlay(): void {
    hideLoading();
    if (!this.scene.get('PlayScene')) {
      throw new Error("Scene 'PlayScene' 未注册");
    }
    this.scene.start('PlayScene');
  }
}
