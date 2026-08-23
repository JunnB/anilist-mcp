import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getWeekWindow, isSameCalendarDay } from "../convex/lib/week.ts";

describe("getWeekWindow", () => {
  it("place un mercredi dans une semaine lundi–dimanche à Paris", () => {
    // mercredi 19 août 2026 15:00 UTC = 17:00 à Paris
    const window = getWeekWindow(Date.UTC(2026, 7, 19, 15, 0, 0), "Europe/Paris");
    assert.equal(window.todayLabel, "19/08/2026");
    assert.equal(window.weekLabel, "17/08–23/08");
    assert.ok(window.weekStartSec < window.todayStartSec);
    assert.ok(window.todayEndSec <= window.weekEndSec);
  });

  it("reconnaît un airing le jour même", () => {
    const window = getWeekWindow(Date.UTC(2026, 7, 19, 15, 0, 0), "Europe/Paris");
    const evening = Math.floor(Date.UTC(2026, 7, 19, 19, 0, 0) / 1000);
    assert.equal(isSameCalendarDay(evening, window), true);
    const monday = window.weekStartSec + 60;
    assert.equal(isSameCalendarDay(monday, window), false);
  });
});
