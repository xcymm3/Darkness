import { createGame, equip, movePlayer, update } from "./combat.js";
import { DUNGEONS, itemKey, WEAPONS } from "./gear.js";

export const STATIONS = {
  armory: { x: 126, y: 179, label: "盔甲架" },
  portal: { x: 514, y: 179, label: "副本传送门" },
};
export const SAVE_KEY = "darkness.campaign.v1";
export const HEROES = {
  hood: { label: "兜帽旅人", atlas: "body", format: "png" },
  rose: { label: "蔷薇", atlas: "rose", format: "webp" },
  cartethyia: { label: "卡提希娅", atlas: "cartethyia", format: "webp" },
};

export function selectHero(campaign, id) {
  if (Object.hasOwn(HEROES, id)) campaign.hero = id;
}

export function cycleHero(campaign) {
  const ids = Object.keys(HEROES);
  selectHero(campaign, ids[(ids.indexOf(campaign.hero) + 1) % ids.length]);
}

export function createCampaign(saved, random = Math.random) {
  const valid = (item) => item && Object.hasOwn(WEAPONS, item.type)
    && Number.isInteger(item.level) && item.level >= 1 && item.level <= 10;
  const items = [{ type: "sword", level: 1 }, { type: "axe", level: 1 }];
  if (Array.isArray(saved?.items)) items.push(...saved.items.filter(valid));
  const inventory = new Map(items.map((item) => [itemKey(item), item]));
  const equipped = inventory.has(saved?.equipped) ? saved.equipped : "sword-1";
  const hero = saved == null ? "rose" : Object.hasOwn(HEROES, saved.hero) ? saved.hero : "hood";
  const campaign = { hero, inventory, equipped, random, game: null, panel: null, lastStation: null, latest: null,
    cleared: new Set(Array.isArray(saved?.cleared) ? saved.cleared.filter((id) => DUNGEONS.some((d) => d.id === id)) : []) };
  returnToRoom(campaign);
  return campaign;
}

export function saveCampaign(campaign) {
  return { hero: campaign.hero, items: [...campaign.inventory.values()], equipped: campaign.equipped, cleared: [...campaign.cleared] };
}

export function returnToRoom(campaign) {
  campaign.game = createGame(campaign.random, { dungeon: null });
  const item = campaign.inventory.get(campaign.equipped);
  equip(campaign.game, item.type, item.level);
  campaign.panel = null;
  campaign.lastStation = null;
  campaign.latest = null;
}

export function equipItem(campaign, key) {
  const item = campaign.inventory.get(key);
  if (!item || campaign.panel !== "armory") return;
  campaign.equipped = key;
  equip(campaign.game, item.type, item.level);
}

export function enterDungeon(campaign, id) {
  const dungeon = DUNGEONS.find((entry) => entry.id === id);
  if (!dungeon || campaign.panel !== "portal") return;
  campaign.game = createGame(campaign.random, { dungeon });
  const item = campaign.inventory.get(campaign.equipped);
  equip(campaign.game, item.type, item.level);
  campaign.panel = null;
  campaign.latest = null;
}

export function closePanel(campaign) {
  campaign.panel = null;
}

export function advanceCampaign(campaign, input, dt) {
  const game = campaign.game;
  if (game.dungeon) {
    update(game, input, dt);
    for (const item of game.newDrops.splice(0)) {
      const key = itemKey(item);
      if (!campaign.inventory.has(key)) campaign.inventory.set(key, item);
      campaign.latest = { ...item, time: game.time };
    }
    if (game.victory) campaign.cleared.add(game.dungeon.id);
    return;
  }
  if (campaign.panel) return;
  game.time += dt;
  movePlayer(game, input, dt);
  const station = Object.keys(STATIONS).find((id) => {
    const { x, y } = STATIONS[id];
    return Math.hypot(x - game.player.x, y - game.player.y) < 39;
  }) ?? null;
  if (station !== campaign.lastStation) {
    campaign.lastStation = station;
    campaign.panel = station;
  }
}
