import { openArmory } from "./armory.js";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Pressable, StyleSheet, Text } from "react-native";
import UpgradeDialog from "./UpgradeDialog.jsx";
import { WEAPONS, chooseUpgrade, attackPower, BOSS, BOSS_TIME, xpNeeded, HEIGHT, MAX_HP, WIDTH } from "./combat.js";
import { advanceCampaign, createCampaign, cycleHero, HEROES, returnToRoom, SAVE_KEY, saveCampaign, selectHero, selectWeapon, EXIT_X } from "./campaign.js";
import { loadAssets, render } from "./render.js";
import "./style.css";

const vectors = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const asset = (id) => `${import.meta.env.BASE_URL}sprites/${id}.png`;

function snapshot({ hero, game, armory }) {
  const { player, kills, time, level, xp, inRoom, defeat, boss, bossKills, bossCount, hpScale, nextBossAt } = game;
  return { hero, armory, weapon: game.weapon, hp: player.hp, power: attackPower(game), pendingUpgrades: game.pendingUpgrades, kills, time: Math.floor(time), level, xp, inRoom, defeat, bossKills, bossCount, hpScale,
    nextBoss: nextBossAt - Math.floor(time), bossMax: boss?.maxHp,
    bossHp: boss ? Math.max(0, Math.ceil(boss.hp)) : null };
}

function clock(seconds) {
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}

function Meter({ type, label, value, max }) {
  return <div className={"meter " + type}>
    <div><span>{label}</span><span>{value} / {max}</span></div>
    <meter aria-label={label} min={0} max={max} value={value} />
  </div>;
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
  const [hud, setHud] = useState(() => snapshot(campaign));
  const [loadState, setLoadState] = useState("loading");
  const [revision, setRevision] = useState(0);
  const displayHud = () => setHud(snapshot(campaign));

  useEffect(() => {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveCampaign(campaign))); }
    catch { /* Play remains available when the browser blocks storage. */ }
  }, [campaign, hud.hero, hud.weapon]);

  useEffect(() => {
    if (!hud.armory) return;
    return openArmory(hud.weapon, id => {
      const icon = new Image();
      icon.alt = "";
      icon.src = import.meta.env.BASE_URL + "sprites/" + (id === "staff" ? "staff.webp" : "sword.png");
      return icon;
    }, id => {
      selectWeapon(campaign, id);
      setHud(snapshot(campaign));
    });
  }, [campaign, hud.armory, hud.weapon]);

  useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let prior = 0;
    let pending = 0;
    const step = 1 / 60;
    let hudTime = 0;
    const pressed = keyboard.current;
    const context = canvas.current.getContext("2d");
    let assets;
    function keydown(event) {
      if (campaign.armory || campaign.game.pendingUpgrades) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === "KeyC" && !event.repeat) {
        cycleHero(campaign);
        return;
      }
      if (Object.hasOwn(vectors, event.code)) {
        event.preventDefault();
        pressed.add(event.code);
      }
    }
    const keyup = (event) => pressed.delete(event.code);
    const clearInput = () => {
      prior = pending = 0;
      pressed.clear();
      touch.current = { x: 0, y: 0 };
    };
    function tick(time) {
      if (campaign.armory || campaign.game.pendingUpgrades) {
        prior = pending = 0;
        raf = requestAnimationFrame(tick);
        return;
      }
      // Keep attacks and contact damage consistent across phone refresh rates.
      if (prior) pending += Math.min((time - prior) / 1000, .2);
      prior = time;
      const before = campaign.game.inRoom;
      let { x, y } = touch.current;
      for (const key of pressed) {
        const [dx, dy] = vectors[key];
        x += dx;
        y += dy;
      }
      while (pending >= step) {
        advanceCampaign(campaign, { x, y }, step, assets.heroes);
        pending -= step;
        if (campaign.armory || campaign.game.pendingUpgrades) {
          clearInput();
          break;
        }
      }
      render(context, campaign.game, assets, campaign.hero);
      if (campaign.armory || campaign.game.pendingUpgrades || time - hudTime >= 85 || before !== campaign.game.inRoom) {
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

  const { inRoom, level, bossHp, pendingUpgrades } = hud;
  const choiceLevel = level - pendingUpgrades + 1;
  const ended = hud.defeat;
  return (
    <main className="shell">
      <header className="topbar">
        <div className="title-group">
          <span className="sigil" aria-hidden="true">✦</span>
          <div><h1>Darkness</h1><span className="subtitle">{inRoom ? "林间营地" : "月影庭园 · 无尽"}</span></div>
        </div>
        <div className="stats">
          <span><small>攻击力</small><strong>{Math.round(hud.power)}</strong></span>
          <span><small>击杀</small><strong>{hud.kills}</strong></span>
          <span><small>{inRoom ? "龙王降临" : "存活"}</small><strong>{clock(inRoom ? BOSS_TIME : hud.time)}</strong></span>
        </div>
      </header>
      <section className="arena" aria-label={inRoom ? "林间营地" : "月影庭园"}>
        <canvas width={WIDTH * 2} height={HEIGHT * 2} ref={canvas}
          aria-label={inRoom ? "向左换武器，向右进入月影庭园" : "自动攻击最近的敌人，拾取经验升级，每两分钟迎战一只夜晶龙王。"}>
          需要支持 Canvas 的浏览器。
        </canvas>
        <div className="arena-hud">
          <div className="vitals">
            <Meter type="health" label="生命" value={hud.hp} max={MAX_HP} />
            <Meter type="xp" label={"Lv." + level + "  经验"} value={hud.xp} max={xpNeeded(level)} />
          </div>
          {bossHp !== null && <Meter type="boss" label={hud.bossCount > 1 ? `龙王 ×${hud.bossCount}` : BOSS.name}
            value={bossHp} max={hud.bossMax} />}
          {!inRoom && <div className="timer">
            <div>下轮龙王 <strong>{clock(hud.nextBoss)}</strong></div>
            <div>敌方生命 <strong key={hud.bossKills}>×{hud.hpScale}</strong></div>
          </div>}
        </div>
        {inRoom && loadState === "ready" && <div className="destination" style={{ left: EXIT_X / WIDTH * 100 + "%" }}>
          <strong>月影庭园 · 无尽</strong>向右走进入 →
        </div>}
        {inRoom && loadState === "ready" && <div className="destination rack-label">
          <strong>盔甲架</strong>← 向左换武器
        </div>}
        {loadState === "ready" && !ended && !hud.armory && !pendingUpgrades && <Joystick movement={touch} />}
        {loadState !== "ready" && <div className="arena-cover" role="status">
          <span>{loadState === "error" ? "素材载入失败" : "正在载入月影庭园…"}</span>
          {loadState === "error" && <button onClick={() => { setLoadState("loading"); setRevision(revision + 1); }}>重试</button>}
        </div>}
        {ended && <div className="arena-cover" role="status">
          <strong>无尽挑战结束</strong>
          <span>存活 {clock(hud.time)} · 击杀 {hud.kills} · Lv.{level}</span>
          <span>击败龙王 {hud.bossKills} 次 · 敌方生命 ×{hud.hpScale}</span>
          <button type="button" onClick={restart}>返回营地</button>
        </div>}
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
        <div className="control-meta">
          <span className="desktop-hint"><kbd>WASD</kbd> 移动 · <kbd>C</kbd> 换人</span>
          <span className="touch-hint">拖动摇杆移动</span>
          <span className="rules">{WEAPONS[hud.weapon].name} · {inRoom ? "左侧换武器 · 右侧出发" : `击败龙王 ${hud.bossKills} 次`}</span>
          {!inRoom && !ended && <Pressable onPress={restart} style={styles.back} accessibilityRole="button">
            <Text style={styles.label}>返回营地</Text>
          </Pressable>}
        </div>
      </footer>
      {pendingUpgrades > 0 && <UpgradeDialog key={choiceLevel} level={choiceLevel}
        weapon={hud.weapon} ranks={campaign.game.ranks} onConfirm={id => {
          chooseUpgrade(campaign.game, id);
          displayHud();
        }} />}
    </main>
  );
}

const styles = StyleSheet.create({
  back: { minHeight: 44, paddingHorizontal: 14, borderColor: "#567577", borderWidth: 1, borderRadius: 8,
    backgroundColor: "#173134", justifyContent: "center" },
  label: { color: "#f3e8c8", fontWeight: "700", fontSize: 12 },
});

createRoot(document.getElementById("root")).render(<App />);
