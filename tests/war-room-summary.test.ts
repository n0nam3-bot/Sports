import { test } from "node:test";
import assert from "node:assert/strict";
import { formatNewWarRoomPlaySummary, summarizeNewWarRoomPlays } from "../src/lib/war-room-summary";

test("summary counts and risks only newly released positive-unit plays", () => {
  assert.deepEqual(
    summarizeNewWarRoomPlays([
      { units: 1 },
      { units: 0.5, carried: false },
      { units: 3, carried: true },
      { units: 0, carried: false },
    ]),
    { count: 2, units: 1.5 },
  );
});

test("a carried-only repeat run reports no new plays and no newly risked units", () => {
  assert.deepEqual(
    summarizeNewWarRoomPlays([{ units: 1.25, carried: true }, { units: 0.5, carried: true }]),
    { count: 0, units: 0 },
  );
});

test("unit total is rounded to cents without mutating the source predictions", () => {
  const predictions = [{ units: 0.3333 }, { units: 0.3333 }, { units: 0.3333 }];
  const before = predictions.map((prediction) => ({ ...prediction }));
  assert.deepEqual(summarizeNewWarRoomPlays(predictions), { count: 3, units: 1 });
  assert.deepEqual(predictions, before);
});

test("invalid, zero and negative stakes do not become plays", () => {
  assert.deepEqual(
    summarizeNewWarRoomPlays([
      { units: Number.NaN },
      { units: Number.POSITIVE_INFINITY },
      { units: 0 },
      { units: -0.25 },
    ]),
    { count: 0, units: 0 },
  );
});

test("an empty summary remains a valid collapsed state", () => {
  assert.deepEqual(summarizeNewWarRoomPlays([]), { count: 0, units: 0 });
});

test("compact commissioner label formats fresh plays and newly risked units", () => {
  assert.equal(formatNewWarRoomPlaySummary({ count: 4, units: 2.5 }), "4 PLAYS · 2.5u RISKED");
  assert.equal(formatNewWarRoomPlaySummary({ count: 1, units: 1 }), "1 PLAY · 1u RISKED");
  assert.equal(formatNewWarRoomPlaySummary({ count: 0, units: 0 }), "NO NEW PLAYS · 0u RISKED");
});
