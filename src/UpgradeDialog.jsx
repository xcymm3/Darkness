import { useEffect, useRef, useState } from "react";
import { upgradeCards } from "./combat.js";
import "./upgrades.css";

export default function UpgradeDialog({ level, ranks, weapon, onConfirm }) {
  const dialog = useRef(null);
  const [chosen, setChosen] = useState(null);
  const done = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  // Keep the simulation paused until the exit transition finishes. The timeout
  // also handles disabled animations and browsers that cancel animationend.
  function finish() {
    if (!chosen || done.current) return;
    done.current = true;
    onConfirm(chosen);
  }

  useEffect(() => {
    if (!chosen) return;
    const fallback = setTimeout(finish, 420);
    return () => clearTimeout(fallback);
  }, [chosen]);

  return (
    <dialog className={"upgrade" + (chosen ? " leaving" : "")} ref={dialog}
      aria-labelledby="upgrade-title" onCancel={event => event.preventDefault()}
      onAnimationEnd={event => {
        if (event.target === event.currentTarget && event.animationName === "upgrade-out") finish();
      }}>
      <header>
        <h2 id="upgrade-title">等级提升 <span>Lv.{level}</span></h2>
        <p>选择一项强化</p>
      </header>
      <div className="boons">
        {upgradeCards(weapon).map(({id, name, stat, percent, icon}, index) => {
          const rank = ranks[id];
          return (
            <article key={id} className={"boon " + id + (chosen === id ? " selected" : "")}
              style={{ "--order": index }}>
              <div className="emblem" aria-hidden="true">
                <img src={import.meta.env.BASE_URL + "sprites/" + icon + ".webp"} alt="" />
              </div>
              <h3>{name}</h3>
              <div className="bonus">{stat} <b>+{percent}%</b></div>
              <div className="total">累计 +{rank * percent}% <span>→</span> <strong>+{(rank + 1) * percent}%</strong></div>
              <button type="button" disabled={!!chosen} aria-label={"确认选择" + name}
                onClick={() => setChosen(id)}>确认</button>
            </article>
          );
        })}
      </div>
    </dialog>
  );
}
