import { createGame, movePlayer, update, WEAPONS } from "./combat.js";

export const RACK_X = 120;
export const EXIT_X = 514;
export const SAVE_KEY = "darkness.campaign.v1";
export const HEROES = {
  cartethyia: { label: "卡提希娅", atlas: "cartethyia", format: "webp" },
  rose: { label: "蔷薇", atlas: "rose", format: "webp" },
};

export function selectHero(campaign, id) {
  if (Object.hasOwn(HEROES, id)) campaign.hero = id;
}

export function cycleHero(campaign) {
  const ids = Object.keys(HEROES);
  selectHero(campaign, ids[(ids.indexOf(campaign.hero) + 1) % ids.length]);
}

export function createCampaign(saved, random = Math.random) {
  const hero = Object.hasOwn(HEROES, saved?.hero) ? saved.hero : "cartethyia";
  const weapon = Object.hasOwn(WEAPONS, saved?.weapon) ? saved.weapon : "sword";
  return { hero, random, game: createGame(random, true, weapon), armory: false, atRack: false };
}

export function saveCampaign({ hero, game }) {
  return { hero, weapon: game.weapon };
}

export function returnToRoom(campaign) {
  campaign.game = createGame(campaign.random, true, campaign.game.weapon);
  campaign.armory = campaign.atRack = false;
}

export function selectWeapon(campaign, id) {
  if (!campaign.game.inRoom || !campaign.armory || !Object.hasOwn(WEAPONS, id)) return;
  campaign.game.weapon = id;
  campaign.armory = false;
}

export function advanceCampaign(campaign, input, dt, heroes) {
  const { game } = campaign;
  if (!game.inRoom) return update(game, input, dt, heroes?.[campaign.hero + "-staff"]?.metadata);
  if (campaign.armory) return;
  game.time += dt;
  movePlayer(game, input, dt);
  if (game.player.x > RACK_X + 80) campaign.atRack = false;
  if (game.player.x <= RACK_X + 44 && !campaign.atRack) {
    campaign.armory = campaign.atRack = true;
    game.player.moving = false;
  }
  if (game.player.x >= EXIT_X) campaign.game = createGame(campaign.random, false, game.weapon);
}
