const { test } = require("node:test"),
  assert = require("node:assert/strict");
const { rows } = require("../videoimport.js");
const team = [{ context_id: "ctx", name: "Spiller", id: "p", jersey: 8 }];
const match = { is_test: true, context_id: "ctx", id: "m" };
const file = {
  format: "rv-video/1",
  videoId: "test",
  events: ["srvI", "opp1", "rec2", "attB", "blkP", "btcT"].map((key, i) => ({
    set: 1,
    ms: 100 + i,
    jersey: "8",
    type: key.slice(0, 3),
    code: key.at(-1),
    rally: i + 1,
    checked: true,
  })),
};
test("kobler drakter og isolerer motstander", () => {
  const batch = rows(file, match, team, "user", []);
  assert.equal(batch.length, 6);
  assert.equal(batch[0].squad_player_id, "p");
  assert.equal(batch[1].squad_player_id, null);
  assert.equal(batch[1].opp_jersey, "8");
  assert.ok(
    batch.every(
      (x) =>
        x.match_id === "m" && x.recorded_by === "user" && x.origin === "app",
    ),
  );
});
test("avviser blandede eller ugyldige filer", () => {
  for (const change of [
    { code: "K" },
    { ms: -1 },
    { type: "undo" },
    { checked: false },
    { jersey: "9" },
    { set: 6 },
    { jersey: "08" },
  ]) {
    const f = structuredClone(file);
    Object.assign(f.events[0], change);
    assert.throws(() => rows(f, match, team, "user", []));
  }
  assert.throws(() =>
    rows(
      { ...file, events: [...file.events, ...file.events] },
      match,
      team,
      "user",
      [],
    ),
  );
});
test("blokkerer feil kamp, tropp og overlapp", () => {
  assert.throws(() =>
    rows(file, { ...match, is_test: false }, team, "user", []),
  );
  assert.throws(() => rows(file, match, [...team, ...team], "user", []));
  assert.throws(() =>
    rows(file, match, team, "user", [{ set_no: 1, type: "att" }]),
  );
  assert.equal(
    rows(file, match, team, "user", [{ set_no: 2, type: "att" }]).length,
    6,
  );
});
