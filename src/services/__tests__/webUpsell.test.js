jest.mock("../trainer", () => ({
  ...jest.requireActual("../trainer"),
  getTrainer: jest.fn(),
}));
jest.mock("../quest", () => ({
  ...jest.requireActual("../quest"),
  hasTrainerMetCurrentTutorialStageRequirements: jest.fn().mockResolvedValue(false),
  hasTrainerMetTutorialStageRequirements: jest.fn().mockResolvedValue(false),
}));

const { ButtonStyle } = require("discord.js");
const { updateDocument } = require("../../database/mongoHandler");
const { timeEnum } = require("../../enums/miscEnums");
const { generateTutorialStateId } = require("../../utils/questUtils");
const { getTrainer } = require("../trainer");
const { setState, deleteState } = require("../state");
const { hasTrainerMetCurrentTutorialStageRequirements } = require("../quest");
const { runWithContext } = require("../bot/asyncContext");
const { getPreInteractionUpsellData, sendUpsells } = require("../misc");

const user = /** @type {DiscordUser} */ ({ id: "player", username: "Leaf", discriminator: "0", avatar: null });
const home = "https://play.pokestar.games/pokestar/";
const now = Date.UTC(2026, 11, 27);
const historyPath = "upsellData.webUpsell";

describe("Discord web promotion", () => {
  let trainer;
  let interaction;

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now);
    jest.clearAllMocks();
    jest.replaceProperty(process, "env", {
      ...process.env,
      WEB_BATTLER_ENABLED: "true",
      WEB_SITE_ORIGIN: "https://play.pokestar.games",
      WEB_BASE_PATH: "/pokestar/",
    });
    trainer = {
      userId: user.id,
      settings: { enableQuestUpsell: true, enableWebUpsell: true },
      upsellData: { tutorialUpsell: { timesSeen: 1, lastSeen: now } },
      tutorialData: { completedTutorialStages: {} },
    };
    interaction = {
      user, replied: true, followUp: jest.fn().mockResolvedValue({}),
      reply: jest.fn().mockRejectedValue(new Error("Already replied")),
    };
    /** @type {jest.Mock} */ (getTrainer).mockImplementation(async () => ({
      data: structuredClone(trainer),
    }));
    /** @type {jest.Mock} */ (updateDocument).mockImplementation(async (_, filter, update) => {
      const expected = filter[historyPath];
      const current = trainer.upsellData.webUpsell;
      if (expected && (expected.timesSeen !== current?.timesSeen || expected.lastSeen !== current?.lastSeen)) {
        return { modifiedCount: 0 };
      }
      if (update.$set?.[historyPath]) trainer.upsellData.webUpsell = update.$set[historyPath];
      if (update.$unset?.[historyPath] !== undefined) delete trainer.upsellData.webUpsell;
      return { modifiedCount: 1 };
    });
  });

  afterEach(() => {
    deleteState(generateTutorialStateId(user.id));
    deleteState("tutorial-root");
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  const send = (context = {}, preInteractionUpsellData = {}) => runWithContext(() => sendUpsells({
    user,
    interaction,
    preInteractionUpsellData,
  }), { user, ...context });

  const expectLink = (url, index = 0) => {
    const [prompt] = interaction.followUp.mock.calls[index];
    expect(prompt.ephemeral).toBe(true);
    expect(prompt.content).toContain(url);
    expect(prompt.content).toContain("/settings");
    expect(prompt.components[0].components[0]).toMatchObject({ style: ButtonStyle.Link, url });
  };

  it("sends the tutorial first and a battle link instead of the generic reminder", async () => {
    delete trainer.upsellData.tutorialUpsell;
    await send({ startedBattleId: "a/b?c" });
    expect(interaction.followUp).toHaveBeenCalledTimes(2);
    expect(interaction.followUp.mock.calls[0][0].content).toContain("/tutorial");
    expectLink(`${home}?battle=a%2Fb%3Fc`, 1);
    expect(trainer.upsellData.webUpsell).toBeUndefined();
  });

  it("prioritizes tutorial completion and leaves the generic slot available", async () => {
    const refreshTutorialState = jest.fn();
    setState({}, 60, "tutorial-root");
    setState({ rootStateId: "tutorial-root", messageRef: { edit: jest.fn() }, refreshTutorialState },
      60, generateTutorialStateId(user.id));
    const before = await getPreInteractionUpsellData({ user });
    /** @type {jest.Mock} */ (hasTrainerMetCurrentTutorialStageRequirements).mockResolvedValueOnce(true);
    await send({}, before);
    expect(refreshTutorialState).toHaveBeenCalledTimes(1);
    expect(interaction.followUp).toHaveBeenCalledTimes(1);
    expect(interaction.followUp.mock.calls[0][0].ephemeral).toBe(true);
    expect(interaction.followUp.mock.calls[0][0].content).toContain("completed a tutorial stage");
    expect(trainer.upsellData.webUpsell).toBeUndefined();
  });

  it("does not announce a previously completed stage on re-enabling quest prompts", async () => {
    trainer.settings.enableQuestUpsell = false;
    const met = /** @type {jest.Mock} */ (hasTrainerMetCurrentTutorialStageRequirements);
    met.mockResolvedValueOnce(true).mockResolvedValueOnce(true);
    const before = await getPreInteractionUpsellData({ user });
    trainer.settings.enableQuestUpsell = true;
    await send({}, before);
    expect(interaction.followUp).toHaveBeenCalledTimes(1);
    expectLink(home);
  });

  it("limits generic reminders across concurrent interactions and keeps battle links uncapped", async () => {
    await Promise.all([send(), send()]);
    expect(interaction.followUp).toHaveBeenCalledTimes(1);
    expectLink(home);
    jest.setSystemTime(now + timeEnum.DAY - 1);
    await send();
    expect(interaction.followUp).toHaveBeenCalledTimes(1);
    jest.setSystemTime(now + timeEnum.DAY);
    await send();
    expectLink(home, 1);
    jest.setSystemTime(now + 7 * timeEnum.DAY);
    await send();
    expect(interaction.followUp).toHaveBeenCalledTimes(2);
    await send({ startedBattleId: "new" });
    expectLink(`${home}?battle=new`, 2);
    expect(trainer.upsellData.webUpsell.timesSeen).toBe(2);
  });

  it("releases a failed generic send for the next interaction", async () => {
    interaction.followUp.mockRejectedValueOnce(new Error("Unavailable"));
    await expect(send()).rejects.toThrow("Unavailable");
    expect(trainer.upsellData.webUpsell).toBeUndefined();
    await send();
    expectLink(home, 1);
  });

  it("disables both web messages independently of quest notifications", async () => {
    trainer.settings.enableWebUpsell = false;
    await send();
    await send({ startedBattleId: "new" });
    expect(interaction.followUp).not.toHaveBeenCalled();
    await send({ completedQuest: { questType: "daily", questId: "buyPokeballs" } });
    expect(interaction.followUp.mock.calls[0][0].content).toContain("/quest");
  });

  it("allows web reminders when quest notifications are disabled", async () => {
    trainer.settings.enableQuestUpsell = false;
    delete trainer.upsellData.tutorialUpsell;
    await send();
    expectLink(home);
  });

  it("never posts web links to a public message or an unfinished reply", async () => {
    interaction = { author: user, reply: jest.fn() };
    await send({ startedBattleId: "new" });
    expect(interaction.reply).not.toHaveBeenCalled();
    interaction = { user, replied: false, deferred: true, followUp: jest.fn() };
    await send();
    expect(interaction.followUp).not.toHaveBeenCalled();
    expect(updateDocument).not.toHaveBeenCalled();
  });

  it.each([
    ["WEB_BATTLER_ENABLED", "false"],
    ["WEB_SITE_ORIGIN", "invalid"],
    ["WEB_BASE_PATH", "//unrelated.example"],
  ])("skips links for %s=%s", async (key, value) => {
    process.env[key] = value;
    await send();
    await send({ startedBattleId: "new" });
    expect(interaction.followUp).not.toHaveBeenCalled();
    expect(updateDocument).not.toHaveBeenCalled();
  });
});
