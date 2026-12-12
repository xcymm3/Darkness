import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { DIRECTIONS, HEIGHT, MAX_HP, WIDTH } from "./combat.js";
import { advanceCampaign, closePanel, createCampaign, enterDungeon, equipItem, HEROES, returnToRoom, SAVE_KEY, saveCampaign, selectHero, STATIONS } from "./campaign.js";
import { attackPower, DUNGEONS, itemKey, WEAPONS } from "./gear.js";
import { loadAssets, render } from "./render.js";
import "./style.css";

const vectors = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const asset = (id) => `${import.meta.env.BASE_URL}sprites/${id}.png`;

function snapshot(campaign) {
  const { player, kills, gold, time, equipped, defeat, dungeon, victory, level, dropCount } = campaign.game;
  return { hero: campaign.hero, hp: player.hp, facing: player.facing, kills, gold, time: Math.floor(time), equipped, defeat, dungeon,
    victory, level, dropCount, panel: campaign.panel, itemCount: campaign.inventory.size, cleared: campaign.cleared.size,
    latest: campaign.latest && time - campaign.latest.time < 4 ? campaign.latest : null };
}

function readSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); }
  catch { return null; }
}

function Joystick({ movement }) {
  const active = useRef(null);
  const [position, setPosition] = useState([0, 0]);

  function move(event) {
    if (event.pointerId !== active.current) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const radius = bounds.width * .32;
    const x = (event.clientX - bounds.left - bounds.width / 2) / radius;
    const y = (event.clientY - bounds.top - bounds.height / 2) / radius;
    const limit = Math.max(1, Math.hypot(x, y));
    movement.current = { x: x / limit, y: y / limit };
    setPosition([x / limit * radius, y / limit * radius]);
  }

  function stop(event) {
    if (active.current !== event.pointerId) return;
    active.current = null;
    movement.current = { x: 0, y: 0 };
    setPosition([0, 0]);
  }

  return <div className="joystick" role="group" aria-label="触控移动摇杆"
    onPointerDown={(event) => {
      if (active.current !== null) return;
      active.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      move(event);
    }} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
    <i style={{ transform: `translate(${position[0]}px, ${position[1]}px)` }} />
  </div>;
}

function App() {
  const [campaign] = useState(() => createCampaign(readSave()));
  const touch = useRef({ x: 0, y: 0 });
  const keyboard = useRef(new Set());
  const canvas = useRef(null);
  const dialog = useRef(null);
  const [hud, setHud] = useState(() => snapshot(campaign));
  const [loadState, setLoadState] = useState("loading");
  const [revision, setRevision] = useState(0);
  const displayHud = () => setHud(snapshot(campaign));

  useEffect(() => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveCampaign(campaign))); }
    catch { /* Play remains available when the browser blocks storage. */ }
  }, [campaign, hud.hero, hud.itemCount, hud.equipped, hud.level, hud.cleared]);

  useEffect(() => {
    const panel = dialog.current;
    if (hud.panel && !panel.open) panel.showModal();
    if (!hud.panel && panel.open) panel.close();
  }, [hud.panel]);

  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let prior = 0;
    let hudTime = 0;
    const pressed = keyboard.current;
    const context = canvas.current.getContext("2d");
    let assets;
    function keydown(event) {
      if (campaign.panel || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === "KeyC" && !event.repeat) {
        selectHero(campaign, campaign.hero === "hood" ? "rose" : "hood");
        return;
      }
      if (Object.hasOwn(vectors, event.code)) {
        event.preventDefault();
        pressed.add(event.code);
      }
    }
    const keyup = (event) => pressed.delete(event.code);
    const clearInput = () => {
      pressed.clear();
      touch.current = { x: 0, y: 0 };
    };
    function tick(time) {
      const dt = prior ? Math.min((time - prior) / 1000, 0.045) : 0;
      prior = time;
      const before = campaign.panel;
      let { x, y } = touch.current;
      for (const key of pressed) {
        const [dx, dy] = vectors[key];
        x += dx;
        y += dy;
      }
      advanceCampaign(campaign, { x, y }, dt);
      if (!before && campaign.panel) clearInput();
      render(context, campaign.game, assets, campaign.hero);
      if (time - hudTime >= 85 || before !== campaign.panel) {
        const next = snapshot(campaign);
        setHud((last) => Object.keys(next).every((key) => last[key] === next[key]) ? last : next);
        hudTime = time;
      }
      raf = requestAnimationFrame(tick);
    }
    loadAssets().then((ready) => {
      if (cancelled) return;
      if (!context) throw new Error("浏览器无法创建游戏画布");
      assets = ready;
      setLoadState("ready");
      raf = requestAnimationFrame(tick);
    }).catch(() => {
      if (!cancelled) setLoadState("error");
    });
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", clearInput);
    document.addEventListener("visibilitychange", clearInput);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", clearInput);
      document.removeEventListener("visibilitychange", clearInput);
    };
  }, [campaign, revision]);

  function restart() {
    returnToRoom(campaign);
    touch.current = { x: 0, y: 0 };
    keyboard.current.clear();
    displayHud();
  }

  const inRoom = !hud.dungeon;
  const ended = hud.defeat || hud.victory;
  const weapon = WEAPONS[hud.equipped];
  function chooseDungeon(id) {
    enterDungeon(campaign, id);
    displayHud();
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="title-group">
          <span className="sigil" aria-hidden="true">✦</span>
          <div><h1>Darkness</h1><span className="subtitle">{hud.dungeon?.name ?? "准备房间"}</span></div>
        </div>
        <div className="stats">
          {inRoom ? <>
            <span><small>武器</small><strong>{hud.itemCount}</strong></span>
            <span><small>通关</small><strong>{hud.cleared}/3</strong></span>
          </> : <>
            <span><small>存活</small><strong>{hud.time}/{hud.dungeon.duration}s</strong></span>
            <span><small>击杀</small><strong>{hud.kills}</strong></span>
            <span><small>掉落</small><strong>{hud.dropCount}</strong></span>
          </>}
        </div>
      </header>
      <section className="arena" aria-label={inRoom ? "准备房间" : hud.dungeon.name}>
        <canvas width={WIDTH * 2} height={HEIGHT * 2} ref={canvas}
          aria-label={inRoom ? "向左靠近盔甲架装备武器，向右靠近传送门选择副本。" : "生存到目标时间，角色自动攻击最近的敌人。"}>
          灰烬地窟战斗区需要支持 Canvas 的浏览器。
        </canvas>
        <div className="arena-hud">
          <div className="health">
            <div><label htmlFor="player-health">生命</label><span>{hud.hp} / {MAX_HP}</span></div>
            <meter id="player-health" className="health-track" min={0} max={MAX_HP} value={hud.hp} />
          </div>
          <span className="direction">朝向 {DIRECTIONS[hud.facing]}</span>
        </div>
        {inRoom && loadState === "ready" && Object.entries(STATIONS).map(([id, station]) =>
          <span key={id} className="station-label" style={{ left: `${station.x / WIDTH * 100}%`, top: `${(station.y + 12) / HEIGHT * 100}%` }}>{station.label}</span>)}
        {hud.latest && <div className="loot-message" role="status">拾获 LV{hud.latest.level} {WEAPONS[hud.latest.type].label}</div>}
        {loadState === "ready" && !ended && !hud.panel && <Joystick movement={touch} />}
        {loadState !== "ready" && <div className="arena-cover" role="status">
          <span>{loadState === "error" ? "地窟素材载入失败" : "正在点燃地窟火把…"}</span>
          {loadState === "error" && <button onClick={() => { setLoadState("loading"); setRevision(revision + 1); }}>重试</button>}
        </div>}
        {ended && <div className="arena-cover defeat">
          <strong>{hud.victory ? "副本通关" : "余烬熄灭"}</strong>
          <span>存活 {hud.time} 秒 · 击杀 {hud.kills} · 武器掉落 {hud.dropCount}</span>
          <button type="button" onClick={restart}>返回准备房间</button>
        </div>}
        <i className="corner top-left" aria-hidden="true" /><i className="corner top-right" aria-hidden="true" />
        <i className="corner bottom-left" aria-hidden="true" /><i className="corner bottom-right" aria-hidden="true" />
      </section>
      <footer className="control-bar">
        <div className="heroes" role="group" aria-label="切换角色">
          {Object.entries(HEROES).map(([id, hero]) => (
            <button key={id} type="button" aria-label={hero.label} aria-pressed={hud.hero === id}
              title={hero.label + "（C 切换角色）"} onClick={() => { selectHero(campaign, id); displayHud(); }}>
              <img src={asset(id + "-portrait")} alt="" />
              <span>{hero.label}</span>
            </button>
          ))}
        </div>
        <View style={styles.loadout}>
          <span className="equipped-label">已装备</span>
            <View style={[styles.weapon, styles.selected]}>
              <img src={asset(hud.equipped)} alt="" className="weapon-icon" />
              <View>
                <Text style={styles.weaponName}>LV{hud.level} {weapon.label}</Text>
                <Text style={styles.damage}>{attackPower(hud.equipped, hud.level)} 攻击</Text>
              </View>
            </View>
        </View>
        <div className="control-meta">
          <span className="desktop-hint"><kbd>WASD</kbd> 移动 · <kbd>C</kbd> 换人{inRoom ? " · 靠近交互" : " · 自动挥砍"}</span>
          <span className="touch-hint">拖动摇杆{inRoom ? " · 靠近地点交互" : " · 自动挥砍"}</span>
          {!inRoom && !ended && <Pressable onPress={restart} style={styles.weapon} accessibilityRole="button">
            <Text style={styles.weaponName}>撤回准备房间</Text>
          </Pressable>}
        </div>
      </footer>
      <dialog className="station-dialog" ref={dialog} aria-labelledby="station-title" onClose={() => {
        closePanel(campaign);
        displayHud();
      }}>
        <div className="dialog-header">
          <h1 id="station-title">{hud.panel === "armory" ? "盔甲架" : "选择副本"}</h1>
          <form method="dialog"><button type="submit">关闭</button></form>
        </div>
        {hud.panel === "armory" ? <>
          <p>铁剑挥砍更快，战斧单次伤害更高。装备等级只提升攻击。</p>
          <div className="selection-list">
            {[...campaign.inventory.values()].sort((a, b) => b.level - a.level || a.type.localeCompare(b.type)).map((item) => {
              const key = itemKey(item);
              const active = key === campaign.equipped;
              return <button type="button" className="choice" key={key} aria-pressed={active}
                onClick={() => { equipItem(campaign, key); displayHud(); }}>
                <img src={asset(item.type)} alt="" className="weapon-icon" />
                <span><strong>LV{item.level} {WEAPONS[item.type].label}</strong>
                  <small>{attackPower(item.type, item.level)} 攻击 · {item.type === "sword" ? "快攻" : "重击"}</small></span>
                {active && <b>已装备</b>}
              </button>;
            })}
          </div>
        </> : <>
          <p>撑到时限即可通关。每次击杀回复 6 点生命，并有 10% 概率掉落武器。掉落会自动收入武器架。</p>
          <div className="selection-list">
            {DUNGEONS.map((dungeon) => (
              <button type="button" key={dungeon.id} className="choice" onClick={() => chooseDungeon(dungeon.id)}>
                <span><strong>{dungeon.name}</strong>
                  <small>{dungeon.difficulty} · {dungeon.duration} 秒 · 掉落 LV1–{dungeon.drops.length}</small></span>
                <b>{campaign.cleared.has(dungeon.id) ? "已通关" : "进入"}</b>
              </button>
            ))}
          </div>
        </>}
      </dialog>
    </main>
  );
}

const palette = {
  ink: "#e8debd", muted: "#aca081", face: "#262820", line: "#474536",
  active: "#383021", activeLine: "#a88952",
};
const styles = StyleSheet.create({
  loadout: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 7 },
  weapon: { minHeight: 44, minWidth: 84, paddingHorizontal: 8, borderColor: palette.line, borderWidth: 1,
    backgroundColor: palette.face, flexDirection: "row", alignItems: "center", gap: 5 },
  selected: { backgroundColor: palette.active, borderColor: palette.activeLine },
  weaponName: { color: palette.ink, fontWeight: "700", fontSize: 12, lineHeight: 15, whiteSpace: "nowrap" },
  damage: { color: palette.muted, fontSize: 10, lineHeight: 13, whiteSpace: "nowrap" },
});

createRoot(document.getElementById("root")).render(<App />);
