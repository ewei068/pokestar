import { navigationHref, playHref, rewardsHref, shopHref } from "../navigation/routes";
import type { SitePage } from "../navigation/routes";

type Lesson = {
  text: string;
  page?: SitePage;
  command?: string;
  playView?: "trainers" | "dungeons" | "tower";
  anchor?: string;
  gifts?: boolean;
  shopItem?: string;
};

const catchLesson = (text: string): Lesson => ({ text, page: "catch", anchor: "catch-one" });
const trainerLesson = (text: string): Lesson => ({ text, page: "play", playView: "trainers" });
const leveling = (level: number): Lesson => ({
  text: `Train or battle until you own six Pokémon at level ${level} or higher.`,
  page: "pokemon",
});

export const tutorialLessons: Partial<Record<string, Lesson>> = {
  welcome: { text: "Claim 10 Poké Balls to get started." },
  useGacha: catchLesson("Catch your first Pokémon. Catch ×1 uses one Poké Ball."),
  dailyRewards: { text: "Claim today's daily gift in Rewards → Gifts.", page: "rewards", gifts: true },
  backpack: { text: "Open your Bag to see your items. This reward is ready after you claim the Daily Rewards lesson.", page: "bag" },
  catchSixPokemon: catchLesson("Catch Pokémon until you own at least six."),
  buildParty: { text: "Fill all six active party slots. Add Pokémon from your collection or use Load & swap with a full preset.", page: "pokemon", anchor: "load-preset" },
  learnBattleTurns: { text: "Speed affects how quickly a Pokémon's readiness fills. The Pokémon whose readiness fills first acts next." },
  learnBattleMoves: { text: "When it’s your turn, choose a move. Check its type, power, and effects before attacking." },
  learnBattleTargets: { text: "After choosing a move, select an eligible target. The highlighted tiles show which Pokémon the move can affect." },
  winNpcBattle: trainerLesson("Win a battle against an NPC trainer. Try the Bug Catcher on Very Easy."),
  buyPokeballs: { text: "Buy five random Poké Balls in Pokemart today.", page: "more", anchor: "shop", shopItem: "0" },
  listPokemon: { text: "Open Pokémon to browse your collection. Claim the Battle an NPC lesson to unlock this reward.", page: "pokemon" },
  viewPokemon: { text: "Select an owned Pokémon to inspect it. Claim the collection lesson to unlock this reward.", page: "pokemon" },
  trainPokemon: { text: "Train or battle until you own a Pokémon at level 12 or higher.", page: "pokemon" },
  trainerInfo: { text: "Check your level, EXP, and money in the account panel. Claim the training lesson to unlock this reward." },
  trainerLevel: trainerLesson("Earn trainer EXP until you reach trainer level 3."),
  levelRewards: { text: "Claim your trainer level rewards in Rewards → Gifts.", page: "rewards", gifts: true },
  locations: { text: "Upgrade Home to level 3 in Pokemart.", page: "more", anchor: "shop", shopItem: "1" },
  beginnerLeveling: leveling(15),
  winEasyDifficulty: trainerLesson("Win an NPC battle on Easy."),
  quests: { text: "Claim a daily quest or achievement reward.", page: "rewards" },
  events: { text: "Use /events in Discord to see active events. Claim the Easy battle lesson to unlock this reward.", command: "/events" },
  voting: { text: "Use /vote in Discord to learn about voting. Claim the Events lesson to unlock this reward.", command: "/vote" },
  userSettings: { text: "Open Settings for audio options. Claim the Events lesson to unlock this reward." },
  intermediateLeveling: leveling(30),
  evolvePokemon: { text: "Inspect Evolution & forms on an owned Pokémon. Claim the Intermediate Leveling lesson to unlock this reward.", page: "pokemon" },
  winMediumDifficulty: trainerLesson("Win an NPC battle on Medium."),
  catchMorePokemon: catchLesson("Catch Pokémon until you own at least 50."),
  catchDarkrai: { text: "Claim 25 tutorial rewards, then use /mythic darkrai in Discord to obtain Darkrai.", command: "/mythic darkrai" },
  autoBattle: { text: "Use Auto in a Discord PvE battle after obtaining Darkrai. Claim while you have fewer than your maximum Dream Cards.", command: "/pve" },
  advancedLeveling: leveling(50),
  winHardDifficulty: trainerLesson("Win an NPC battle on Hard."),
  battleTower: { text: "Clear a floor in the Battle Tower.", page: "play", playView: "tower" },
  eliteLeveling: leveling(75),
  winVeryHardDifficulty: trainerLesson("Win an NPC battle on Very Hard."),
  pvp: { text: "Challenge another player with /pvp in Discord. Claim the Elite Leveling lesson to unlock this reward.", command: "/pvp" },
  leaderboards: { text: "Check the leaderboards in Discord. Claim the Very Hard battle lesson to unlock this reward.", command: "/leaderboards" },
  maximumLeveling: leveling(100),
  evTrainingLocation: { text: "Upgrade Track to level 3 in Pokemart.", page: "more", anchor: "shop", shopItem: "7" },
  evTraining: { text: "Train a Pokémon until it has 252 Speed EVs. If you own Track, open Train on an owned Pokémon.", page: "pokemon" },
  dungeons: { text: "Defeat New Island in Dungeons.", page: "play", playView: "dungeons" },
  catchMew: { text: "After defeating New Island, use /mythic mew in Discord to obtain Mew.", command: "/mythic mew" },
};

export function tutorialDestination(lesson: Lesson | undefined, url: URL) {
  if (lesson?.command) return { href: "https://discord.gg/ygVPUXeJXZ", label: "Go to Pokestar Discord (opens in a new tab)", external: true };
  if (lesson?.gifts) return { href: rewardsHref(url, "gifts"), label: "Go to Gifts", external: false };
  if (!lesson?.page) return null;
  if (lesson.shopItem) {
    const view = lesson.shopItem === "0" ? "supplies" : "locations";
    return { href: shopHref(url, view, lesson.shopItem), label: "Go", external: false };
  }
  const href = lesson.playView
    ? playHref(url, { view: lesson.playView, npcId: null, difficulty: null, dungeonId: null, floor: null })
    : navigationHref(url, lesson.page);
  return { href, label: "Go", external: false };
}
