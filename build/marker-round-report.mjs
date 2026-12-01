import { writeFile } from "node:fs/promises";

const project = "scorecard-f41b8";
const root = `projects/${project}/databases/(default)/documents`;
const base = `https://firestore.googleapis.com/v1/${root}`;
const readTime = new Date(Date.now() - 5000).toISOString();
const token = process.env.ACCESS_TOKEN;

const array = (value) => Array.isArray(value) ? value : [];
const int = (value) => Number.isInteger(value) && value >= 1 && value <= 20;
const score = (value) => int(value) || value === "X";
const key = (value) => String(value ?? "").trim().toLowerCase();
const segment = (value) => typeof value === "string" && !!value && !value.includes("/");
const tableCell = (value) => String(value || "—").replace(/[\r\n]+/g, " ")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/[\\|`*_\[\]]/g, (character) => `\\${character}`);

function decode(value) {
  if (value.mapValue) return fields(value.mapValue.fields);
  if (value.arrayValue) return array(value.arrayValue.values).map(decode);
  if ("integerValue" in value) return Number(value.integerValue);
  return Object.values(value)[0];
}

function fields(values = {}) {
  return Object.fromEntries(Object.entries(values).map(([name, value]) => [name, decode(value)]));
}

async function firestore(operation, url, body) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    let response;
    try {
      response = await fetch(url, {
        method: body ? "POST" : "GET",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) return await response.json();
    } catch {
      if (attempt === 4) throw new Error(`${operation} failed after four attempts.`);
    }
    if (response && (![408, 429].includes(response.status) && response.status < 500 || attempt === 4)) {
      throw new Error(`${operation} failed with HTTP ${response.status}.`);
    }
    await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
  }
}

async function list(collection, mask) {
  const documents = [];
  const params = new URLSearchParams({ pageSize: "300", readTime });
  for (const field of mask) params.append("mask.fieldPaths", field);
  do {
    const page = await firestore(collection, `${base}/${collection}?${params}`);
    for (const doc of page.documents ?? []) {
      documents.push({ id: doc.name.split("/").at(-1), ...fields(doc.fields) });
    }
    if (!page.nextPageToken) return documents;
    params.set("pageToken", page.nextPageToken);
  } while (true);
}

async function getDocuments(paths, mask, operation) {
  const names = [...new Set(paths)].map((path) => `${root}/${path}`);
  const results = new Map();
  for (let index = 0; index < names.length; index += 100) {
    const documents = names.slice(index, index + 100);
    const rows = await firestore(operation, `${base}:batchGet`, {
      documents, readTime, mask: { fieldPaths: mask },
    });
    const answered = new Set();
    for (const row of rows) {
      if (row.found) results.set(row.found.name.slice(root.length + 1), fields(row.found.fields));
      if (row.found || row.missing) answered.add(row.found?.name ?? row.missing);
    }
    if (documents.some((name) => !answered.has(name))) throw new Error(`${operation} returned an incomplete result.`);
  }
  return results;
}

function roundPath(submission, player) {
  const id = submission.rounds?.[player.golferId];
  if (segment(id) && segment(player.assocId)) return `associations/${player.assocId}/rounds/${id}`;
}

function gamePath(game) {
  if (segment(game?.assocId) && segment(game?.id)) return `associations/${game.assocId}/games/${game.id}`;
}

function countLivePlayers(live) {
  const order = array(live.setup?.order);
  if (!order.length) return [];
  return array(live.setup?.players).filter((player, index) => {
    const holes = order.slice(Number(player.from) || 0);
    return holes.length && holes.every((hole) => score(live.scores?.[index]?.[hole]));
  });
}

function groupCards(submissions, liveCards) {
  const previous = new Map(submissions.filter((sub) => sub.repostedAs).map((sub) => [sub.repostedAs, sub.id]));
  const groups = new Map();
  function group(id) {
    const seen = new Set();
    while (previous.has(id) && !seen.has(id)) {
      seen.add(id);
      id = previous.get(id);
    }
    if (seen.has(id)) throw new Error("A card re-post chain contains a cycle.");
    if (!groups.has(id)) groups.set(id, { submissions: [], live: [] });
    return groups.get(id);
  }
  for (const sub of submissions) group(sub.id).submissions.push(sub);
  for (const live of liveCards) group(live.cardId || live.id).live.push(live);
  return groups;
}

function summarize(group, rounds, games, gameKeys) {
  const submissions = group.submissions;
  const live = group.live.sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0))[0];
  const latest = submissions.find((sub) => !sub.repostedAs) ?? submissions[0];
  const setup = latest?.card ?? live?.setup;
  const tagged = gamePath(setup?.game) || gameKeys.get(live?.gameKey);
  const gameId = tagged || live?.gameKey;
  const players = new Map();
  const knownNames = new Set();
  for (const sub of submissions) {
    for (const player of array(sub.card?.players)) {
      if (!segment(player.golferId)) continue;
      knownNames.add(key(player.name));
      const path = roundPath(sub, player);
      const round = rounds.get(path);
      let result = "unverified";
      if (round) {
        if (round.golferId === player.golferId &&
            (round.cardId === sub.id || !round.cardId && round.enteredVia === "marker")) result = "posted";
      } else if (sub.status === "posted" && path) result = "removed";
      else if (sub.status === "sent") result = "pending";
      else if (sub.status === "refused") result = "unposted";
      if (!players.has(player.golferId)) players.set(player.golferId, []);
      players.get(player.golferId).push(result);
    }
  }

  const totals = { posted: 0, unposted: 0, pending: 0, removed: 0, unverified: 0 };
  for (const statuses of players.values()) {
    const status = ["posted", "pending", "removed", "unposted", "unverified"]
      .find((candidate) => statuses.includes(candidate));
    totals[status]++;
  }

  if (live) {
    const livePlayers = countLivePlayers(live);
    if (!submissions.length) {
      totals[live.posted ? "unverified" : "unposted"] += livePlayers.length;
    } else if (latest?.id === live.cardId && !live.posted) {
      // Live cards omit golfer IDs. Only count names absent from the submission
      // when the live card agrees on the submitted names.
      const liveNames = array(live.setup?.players).map((player) => key(player.name));
      if ([...knownNames].every((name) => name && liveNames.filter((liveName) => liveName === name).length === 1)) {
        for (const player of livePlayers) {
          const name = key(player.name);
          if (name && !knownNames.has(name) && liveNames.filter((liveName) => liveName === name).length === 1) {
            totals.unposted++;
          }
        }
      }
    }
  }
  if (!Object.values(totals).some(Boolean)) return null;

  return {
    date: setup?.date || "",
    course: setup?.course?.name || live?.setup?.course?.name,
    location: setup?.course?.where,
    gameId,
    game: games.get(tagged)?.name || setup?.game?.name || (gameId ? "Name unavailable" : ""),
    ...totals,
  };
}

async function main() {
  const output = process.argv[2];
  if (!token || !output) throw new Error("The Firebase token and report destination are required.");
  const [submissions, allLive] = await Promise.all([
    list("markerSubmissions", ["status", "rounds", "repostedAs", "card.date", "card.course", "card.game",
      "card.players"]),
    list("markerLive", ["status", "posted", "cardId", "endedAt", "setup.date", "setup.course", "setup.order",
      "setup.players", "scores", "gameKey"]),
  ]);
  const live = allLive.filter((card) => card.status === "finished");
  const roundPaths = submissions.flatMap((sub) => array(sub.card?.players).map((player) => roundPath(sub, player))).filter(Boolean);
  const gameKeys = new Map();
  for (const sub of submissions) {
    const game = sub.card?.game;
    const path = gamePath(game);
    if (path) gameKeys.set(`${game.assocId}_${game.id}_${sub.card.date}`, path);
  }
  const [rounds, games] = await Promise.all([
    getDocuments(roundPaths, ["cardId", "golferId", "enteredVia"], "Scorecard round lookup"),
    getDocuments(gameKeys.values(), ["name"], "Scorecard game lookup"),
  ]);
  const rows = [...groupCards(submissions, live).values()].map((group) => summarize(group, rounds, games, gameKeys))
    .filter(Boolean).sort((a, b) => b.date.localeCompare(a.date) || String(a.course).localeCompare(String(b.course)));
  const columns = ["posted", "unposted", "pending", "removed", "unverified"];
  const total = (group, column) => group.reduce((sum, row) => sum + row[column], 0);
  const lines = [
    "# The Marker rounds in The Scorecard",
    "",
    `Firestore snapshot at ${readTime}.`,
    "",
    `**${rows.length} recorded cards**. Each row counts individual golfer rounds. A card may have several players.`,
    "",
    "| Posted now | Recorded unposted | Pending | Previously posted, removed | Unverified |",
    "| ---: | ---: | ---: | ---: | ---: |",
    `| ${columns.map((column) => total(rows, column)).join(" | ")} |`,
    "",
    "The unposted count is a minimum. Firebase only sees submitted cards and live cards shared with a follower or caddie. Live copies are cleaned up after about 30 days. Cards that stayed on a phone, guests absent from both server records, and duplicate identities that cannot be resolved from a live card may be missing.",
    "",
    "Posted rounds were checked against their actual Scorecard documents. Pending submissions and previously posted rounds that were removed have separate counts. A confirmed re-post is counted once per golfer across the original and replacement cards.",
  ];
  const byGame = Map.groupBy(rows.filter((row) => row.gameId), (row) => row.gameId);
  if (byGame.size) {
    lines.push("", "## Games with recorded rounds", "",
      "| Game | Dates played | Golf course | Posted | Unposted | Pending | Removed | Unverified |",
      "| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |");
    for (const cards of byGame.values()) {
      const dates = [...new Set(cards.map((card) => card.date).filter(Boolean))].sort().join(", ");
      const courses = [...new Set(cards.map((card) => card.course).filter(Boolean))].sort().join(", ");
      lines.push(`| ${[cards[0].game, dates, courses].map(tableCell).join(" | ")} | ${columns.map((column) => total(cards, column)).join(" | ")} |`);
    }
  }
  const sections = [
    ["Cards with a score currently posted", rows.filter((row) => row.posted)],
    ["Cards with no score currently posted", rows.filter((row) => !row.posted)],
  ];
  for (const [heading, cards] of sections) {
    lines.push("", `## ${heading} (${cards.length})`, "",
      "| Date played | Golf course | Location | Game | Posted | Unposted | Pending | Removed | Unverified |",
      "| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |");
    for (const row of cards) {
      lines.push(`| ${[row.date, row.course, row.location, row.game].map(tableCell).join(" | ")} | ${columns.map((column) => row[column]).join(" | ")} |`);
    }
  }
  await writeFile(output, lines.join("\n") + "\n", { mode: 0o600 });
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
