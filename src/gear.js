export const WEAPONS = {
  sword: { label: "铁剑", damage: 22, reach: 61, arc: 1.35, duration: 0.36, impact: 0.43, recovery: 0.12, color: "#e8d7a2" },
  axe: { label: "战斧", damage: 34, reach: 66, arc: 1.85, duration: 0.53, impact: 0.51, recovery: 0.23, color: "#edab77" },
};

export const DUNGEONS = [
  { id: "catacombs", name: "灰烬墓道", difficulty: "简单", duration: 75, hp: 18, hpGrowth: .24, speed: 53,
    speedGrowth: .25, damage: 4, spawn: 1.77, minSpawn: 1.22, drops: [25, 30, 25, 20] },
  { id: "forge", name: "沉铁工坊", difficulty: "普通", duration: 105, hp: 42, hpGrowth: .25, speed: 73,
    speedGrowth: .32, damage: 7, spawn: 1.68, minSpawn: 1.12, drops: [2, 6, 15, 22, 20, 23, 12] },
  { id: "crypt", name: "黑焰地窟", difficulty: "困难", duration: 150, hp: 78, hpGrowth: .21, speed: 99,
    speedGrowth: .25, damage: 11, spawn: 1.60, minSpawn: 1.07, drops: [1, 2, 3, 7, 15, 24, 26, 13, 6, 3] },
];

export const itemKey = ({ type, level }) => `${type}-${level}`;

export function attackPower(type, level) {
  const step = level - 1;
  const bonus = type === "sword" ? 5 * step + 1.06 * step ** 2 : 8 * step + .8 * step ** 2;
  return WEAPONS[type].damage + Math.floor(bonus);
}

export function rollWeapon(dungeon, random) {
  if (random() >= .1) return null;
  let roll = random() * 100;
  let index = 0;
  while (index < dungeon.drops.length - 1 && roll >= dungeon.drops[index]) {
    roll -= dungeon.drops[index++];
  }
  return { type: random() < .5 ? "sword" : "axe", level: index + 1 };
}
