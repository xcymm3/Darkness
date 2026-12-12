import { WEAPONS } from "./combat.js";

// The React and Craft clients use the same native modal and keyboard focus.
export function openArmory(current, image, onSelect) {
  const dialog = document.createElement("dialog");
  dialog.className = "upgrade armory";
  dialog.setAttribute("aria-labelledby", "rack-title");
  dialog.innerHTML = '<header><h2 id="rack-title">营地盔甲架</h2><p>选择出战武器</p></header><div class="boons"></div>';
  const cards = dialog.querySelector(".boons");
  let chosen, timer;
  const finish = () => {
    if (!dialog.open || !chosen) return;
    dialog.close();
    clearTimeout(timer);
    onSelect(chosen);
  };
  const choose = id => {
    if (chosen) return;
    chosen = id;
    cards.querySelectorAll("button").forEach(button => { button.disabled = true; });
    cards.querySelector("." + id).classList.add("selected");
    dialog.classList.add("leaving");
    timer = setTimeout(finish,420);
  };
  for (const [id, weapon] of Object.entries(WEAPONS)) {
    const card = document.createElement("article");
    card.className = "boon " + id + (id === "staff" ? " sharp" : " swift");
    card.style.setProperty("--order", cards.childElementCount);
    const { damage, duration, recovery } = weapon.action;
    const interval = Number((duration + recovery).toFixed(3));
    card.innerHTML = '<div class="emblem"></div><h3>' + weapon.name + '</h3>' +
      '<div class="bonus">' + weapon.desc + '</div>' +
      '<div class="total">伤害 ' + damage + ' · ' + interval + ' 秒/次</div>' +
      '<button type="button">' + (id === current ? "保持装备" : "装备") + '</button>';
    card.firstElementChild.append(image(id));
    const button = card.querySelector("button");
    button.setAttribute("aria-label", button.textContent + weapon.name);
    button.onclick = () => choose(id);
    cards.append(card);
  }
  dialog.oncancel = event => { event.preventDefault(); choose(current); };
  dialog.onanimationend = event => {
    if (event.target === dialog && event.animationName === "upgrade-out") finish();
  };
  document.body.append(dialog);
  dialog.showModal();
  return () => {
    clearTimeout(timer);
    dialog.close();
    dialog.remove();
  };
}
