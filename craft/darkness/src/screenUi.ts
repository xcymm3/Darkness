import { getUiStage } from './display/ui-stage';

function setRect(element: HTMLElement, rect: { x: number; y: number; width: number; height: number }): void {
  Object.assign(element.style, { position: 'absolute', left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
}

function createButton(doc: Document, options: { label: string; onClick: () => void; className?: string }) {
  const element = doc.createElement('button');
  element.type = 'button';
  element.textContent = options.label;
  element.className = options.className ?? '';
  element.style.pointerEvents = 'auto';
  element.addEventListener('click', options.onClick);
  return { element, dispose() { element.removeEventListener('click', options.onClick); element.remove(); } };
}

const NATIVE_HIT_STYLE_ID = 'screen-ui-native-hit';
const NATIVE_HIT_CSS = [
  '#game button,#game input,#game select,#game textarea,#game a,#game [role="button"]{pointer-events:auto}',
  '#game button{-webkit-appearance:none;appearance:none}',
  ':where(#game) button{border:2px solid var(--hud-btn-edge,rgba(214,181,106,.55));border-radius:var(--hud-btn-radius,10px);background:var(--hud-btn-fill,rgba(28,22,18,.88));color:var(--hud-btn-ink,#f3ead8);font:600 28px/1.2 var(--hud-font,system-ui,"Microsoft YaHei",sans-serif);text-shadow:0 2px 4px rgba(0,0,0,.7)}',
].join('');

function ensureNativeHitCss(doc: Document): void {
  if (doc.getElementById(NATIVE_HIT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = NATIVE_HIT_STYLE_ID;
  style.textContent = NATIVE_HIT_CSS;
  doc.head.appendChild(style);
}

export type ScreenRect = { x: number; y: number; width: number; height: number };

export type ScreenPanel = {
  root: HTMLDivElement;
  setOpen: (open: boolean) => void;
  isOpen: () => boolean;
  dispose: () => void;
};

export type ScreenPanelOptions = {
  rect?: ScreenRect;
  scroll?: boolean;
  scrim?: boolean;
  close?: boolean;
};

export type ScreenUi = {
  width: number;
  height: number;
  layer: (name: string) => HTMLDivElement;
  button: (
    host: string | HTMLElement,
    options: { label: string; rect?: ScreenRect; onClick: () => void },
  ) => { element: HTMLButtonElement; dispose: () => void };
  text: (host: string | HTMLElement, options: { text: string }) => HTMLDivElement;
  panel: (options?: ScreenPanelOptions) => ScreenPanel;
  dispose: () => void;
};

function isPanelBody(node: HTMLElement): boolean {
  return node.classList.contains('screen-panel-body');
}

export function mountScreenUi(): ScreenUi {
  const host = document.getElementById('game');
  if (!host) throw new Error('#game 不存在');
  ensureNativeHitCss(document);
  const stage = getUiStage();

  const resolveParent = (target: string | HTMLElement): HTMLDivElement =>
    typeof target === 'string' ? stage.layer(target) : (target as HTMLDivElement);

  const mountButton = (
    parent: HTMLElement,
    options: { label: string; rect?: ScreenRect; onClick: () => void; className?: string },
  ) => {
    const btn = createButton(document, {
      label: options.label,
      onClick: options.onClick,
      ...(options.className ? { className: options.className } : {}),
    });
    parent.appendChild(btn.element);
    if (options.rect && !isPanelBody(parent)) {
      setRect(btn.element, options.rect);
    }
    return btn;
  };

  return {
    get width() {
      return stage.logical.logicW;
    },
    get height() {
      return stage.logical.logicH;
    },
    layer: (name) => stage.layer(name),
    button(target, options) {
      return mountButton(resolveParent(target), options);
    },
    text(target, options) {
      const parent = resolveParent(target);
      const el = document.createElement('div');
      el.className = 'screen-text';
      el.textContent = options.text;
      parent.appendChild(el);
      return el;
    },
    panel(options = {}) {
      const useFixed = Boolean(options.rect);
      const scrimOn = options.scrim !== false;
      const closeOn = options.close === true;

      const scrim = document.createElement('div');
      scrim.className = 'screen-scrim screen-hidden';
      scrim.style.pointerEvents = 'auto';
      scrim.style.inset = '0';
      if (scrimOn) stage.layer('scrim').appendChild(scrim);

      const box = document.createElement('div');
      box.className = 'screen-panel screen-hidden';
      box.style.pointerEvents = 'auto';
      if (useFixed && options.rect) {
        setRect(box, options.rect);
        box.style.transform = 'none';
      }
      stage.layer('modal').appendChild(box);

      let open = false;
      const setOpen = (next: boolean) => {
        open = next;
        if (scrimOn) scrim.classList.toggle('screen-hidden', !next);
        box.classList.toggle('screen-hidden', !next);
      };

      let closeBtn: { dispose: () => void } | undefined;
      if (closeOn) {
        const head = document.createElement('div');
        head.className = 'screen-panel-head';
        box.appendChild(head);
        closeBtn = mountButton(head, {
          label: '关闭',
          className: 'screen-panel-close',
          onClick: () => setOpen(false),
        });
      }

      const body = document.createElement('div');
      body.className = 'screen-panel-body';
      body.style.pointerEvents = 'auto';
      if (options.scroll === false) body.style.overflow = 'hidden';
      box.appendChild(body);

      const onScrimClick = () => {
        if (closeOn) setOpen(false);
      };
      const onKey = (event: KeyboardEvent) => {
        if (!closeOn || event.key !== 'Escape' || !open) return;
        event.preventDefault();
        setOpen(false);
      };
      if (scrimOn) scrim.addEventListener('click', onScrimClick);
      document.addEventListener('keydown', onKey);

      return {
        root: body,
        setOpen,
        isOpen: () => open,
        dispose: () => {
          setOpen(false);
          document.removeEventListener('keydown', onKey);
          if (scrimOn) {
            scrim.removeEventListener('click', onScrimClick);
            scrim.remove();
          }
          closeBtn?.dispose();
          box.remove();
        },
      };
    },
    dispose: () => {
      /* 舞台由 main.ts 的 initUiStage 持有，Scene 关闭不清掉 #ui-root */
    },
  };
}
