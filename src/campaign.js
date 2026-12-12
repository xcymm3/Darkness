import { createGame, movePlayer, update } from "./combat.js";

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
  return { hero, random, game: createGame(random, true) };
}

export function saveCampaign({ hero }) {
  return { hero };
}

export function returnToRoom(campaign) {
  campaign.game = createGame(campaign.random, true);
}

export function advanceCampaign(campaign, input, dt) {
  const { game } = campaign;
  if (!game.inRoom) return update(game, input, dt);
  game.time += dt;
  movePlayer(game, input, dt);
  if (game.player.x >= EXIT_X) campaign.game = createGame(campaign.random);
}
