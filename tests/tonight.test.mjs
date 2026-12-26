import assert from "node:assert/strict";
import { test } from "node:test";
import { approachTiming, passDay, pickLaunches, restOfNight } from "../src/app/tonight/when.ts";
import { getLocalNight, getNightOutlook } from "../src/app/space-weather/outlook.ts";
import { closestApproach, diameterRange, updatedAt } from "../src/components/approaches.ts";

process.env.TZ = "America/New_York";

const at = (local) => new Date(local).getTime();

function day(start, now) {
	return passDay(at(start), at(now), getLocalNight(at(now)));
}

test("a pass is named by the night or day it falls on", () => {
	// Dark comes before 6 PM in winter.
	assert.equal(day("2026-12-26T17:30", "2026-12-26T09:00"), "Tonight");
	assert.equal(day("2026-12-27T05:59", "2026-12-26T21:00"), "Tonight");
	assert.equal(day("2026-12-27T05:00", "2026-12-27T02:00"), "Tonight");
	assert.equal(day("2026-12-27T06:00", "2026-12-26T21:00"), "Tomorrow morning");
	assert.equal(day("2026-12-27T06:30", "2026-12-27T02:00"), "This morning");
	assert.equal(day("2026-12-27T19:00", "2026-12-27T02:00"), "This evening");
	assert.equal(day("2026-12-27T19:00", "2026-12-26T21:00"), "Tomorrow evening");
	assert.equal(day("2026-12-29T19:00", "2026-12-26T21:00"), "Tuesday, December 29");
	// The night that the clocks go forward.
	assert.equal(day("2027-03-15T06:30", "2027-03-13T23:00"), "Monday, March 15");
});

const now = at("2026-12-26T21:00");
const night = getLocalNight(now);
const utc = (local) => new Date(local).toISOString();
const launch = (id, changes) => ({ id, t0: null, win_open: null, win_close: null, ...changes });
const ids = (launches) => launches.map(({ id }) => id);

test("a window left open for a day is dropped before launches are picked", () => {
	const picked = pickLaunches([
		launch("days old", { win_open: utc("2026-12-23T15:00") }),
		launch("a day old", { win_open: utc("2026-12-25T21:00") }),
		launch("under a day", { win_open: utc("2026-12-25T21:01") }),
		launch("still open", { win_open: utc("2026-12-23T15:00"), win_close: utc("2026-12-26T23:00") }),
		launch("closes before it opens", { win_open: utc("2026-12-25T15:00"), win_close: utc("2026-12-25T09:00") }),
		launch("lifted off", { t0: utc("2026-12-26T20:00") }),
		launch("date only", {}),
	], now, night, 10);
	assert.deepEqual(ids(picked.shown), ["under a day", "still open", "date only"]);
	assert.deepEqual(ids(picked.soon), ["under a day", "still open"]);
});

test("launches that can go before tonight ends lead, and the list is capped", () => {
	const launches = [
		launch("no time", { t0: "2026-12-27" }),
		launch("at 6 AM", { t0: utc("2026-12-27T06:00") }),
		launch("later", { t0: utc("2026-12-30T12:00") }),
		launch("tonight", { t0: utc("2026-12-27T05:00") }),
	];
	assert.deepEqual(ids(pickLaunches(launches, now, night).shown), ["tonight", "no time", "at 6 AM"]);
	assert.deepEqual(ids(pickLaunches(launches, now, night).soon), ["tonight"]);
	assert.deepEqual(pickLaunches([], now, night), { shown: [], soon: [] });
	// In the morning, tonight still ends the following day.
	const morning = at("2026-12-26T07:00");
	const today = [launch("10 AM", { t0: utc("2026-12-26T10:00") })];
	assert.deepEqual(ids(pickLaunches(today, morning, getLocalNight(morning)).soon), ["10 AM"]);
});

test("the aurora outlook covers only what is left of the night", () => {
	const afternoon = at("2026-12-26T15:00");
	assert.deepEqual(restOfNight(afternoon, night), { start: night.start, end: night.end, underWay: false });
	assert.deepEqual(restOfNight(now, night), { start: now, end: night.end, underWay: true });
	const late = at("2026-12-27T02:00");
	assert.equal(restOfNight(late, getLocalNight(late)).start, late);

	const period = (local, kp) => ({ startsAtUtc: utc(local), kp, kind: "predicted", noaaScale: null });
	const geomagnetic = { periodHours: 3, series: [period("2026-12-26T16:00", 7), period("2026-12-26T19:00", 2)] };
	assert.equal(getNightOutlook(geomagnetic, restOfNight(now, night)).peak.kp, 2);
});

test("an approach is described as coming or past, and left out without a time", () => {
	assert.deepEqual(approachTiming(now + 1, now), { label: "Closest at", time: now + 1 });
	assert.equal(approachTiming(now - 1, now).label, "Passed closest at");
	for (const time of [undefined, null, NaN, 0, "1798318860000"]) assert.equal(approachTiming(time, now), undefined);
});

test("the closest approach ignores objects without a pass by Earth", () => {
	const object = (name, miles, body = "Earth") => ({
		name,
		close_approach_data: [{ orbiting_body: body, miss_distance: { miles } }],
	});
	const objects = [object("far", "900"), object("mars", "1", "Mars"), object("near", "200"), object("bad", "soon")];
	assert.equal(closestApproach(objects).object.name, "near");
	assert.equal(closestApproach(objects).distance, 200);
	const twice = {
		close_approach_data: [[500, 1], [300, 2], [400, 3]].map(([miles, time]) => ({
			orbiting_body: "Earth", miss_distance: { miles: String(miles) }, epoch_date_close_approach: time,
		})),
	};
	assert.equal(closestApproach([twice]).time, 2);
	assert.equal(closestApproach([object("bad", "")]), undefined);
	assert.equal(closestApproach([]), undefined);
});

test("diameters are given in feet when small, and the feed time is read as UTC", () => {
	const across = (min, max) => diameterRange({
		estimated_diameter: { miles: { estimated_diameter_min: min, estimated_diameter_max: max } },
	});
	assert.equal(across(0.05, 0.25), "264 ft to 0.3 mi");
	assert.equal(across(undefined, 1), undefined);
	assert.equal(diameterRange({}), undefined);
	assert.equal(updatedAt("2026-12-26 05:00:24.033306951 UTC").toISOString(), "2026-12-26T05:00:24.033Z");
	assert.equal(updatedAt("soon"), undefined);
});
