// Update one Pokestar Project item. The agent decides when scope is complete.
import { execFileSync } from "node:child_process";

const [action, number] = process.argv.slice(2);
const run = (command, ...args) => execFileSync(command, args, { encoding: "utf8" }).trim();
const git = (...args) => run("git", ...args);
const gh = (...args) => run("gh", ...args);
const repo = "ewei068/pokestar";
const project = "PVT_kwHOA2oREc4BpNBt";
const status = action === "start" ? "In Progress" : "In Testing";

function update() {
  if (!["start", "testing"].includes(action) || !/^[1-9]\d*$/.test(number)) {
    throw Error("Usage: node scripts/dev/ticket.mjs <start|testing> ISSUE_NUMBER");
  }
  const branch = git("branch", "--show-current");
  if (!branch || branch === "main") throw Error("Use the active batch branch.");
  if (action === "testing") {
    const remote = git("ls-remote", "origin", "refs/heads/" + branch).split(/\s/)[0];
    if (remote !== git("rev-parse", "HEAD")) throw Error("Push the batch branch before marking work In Testing.");
    git("fetch", "--quiet", "origin", "main");
    const messages = git("log", "--format=%B", "FETCH_HEAD..HEAD");
    if (!new RegExp("#" + number + "(?![0-9])").test(messages)) {
      throw Error("No batch commit references #" + number + ".");
    }
  }
  const read = () => JSON.parse(gh("issue", "view", number, "-R", repo, "--json", "state,url,projectItems"));
  const current = issue => issue.projectItems.find(item => item.title === "Pokestar")?.status?.name;
  const issue = read();
  if (issue.state !== "OPEN") throw Error("Expected an open issue.");
  if (current(issue) !== status) {
    const item = gh("project", "item-add", "3", "--owner", "ewei068", "--url", issue.url, "--format", "json", "--jq", ".id");
    const field = JSON.parse(gh("project", "field-list", "3", "--owner", "ewei068", "--format", "json"))
      .fields.find(value => value.name === "Status");
    const option = field?.options.find(value => value.name === status);
    if (!option) throw Error("Missing Project status " + status);
    gh("project", "item-edit", "--project-id", project, "--id", item, "--field-id", field.id,
      "--single-select-option-id", option.id);
    if (current(read()) !== status) throw Error("Project status did not persist.");
  }
  console.log("#" + number + " · " + status);
}

try {
  update();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
