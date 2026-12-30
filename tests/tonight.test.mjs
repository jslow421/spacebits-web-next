import assert from "node:assert/strict";
import { test } from "node:test";
import { approachTiming, passDay, pickLaunches, restOfNight } from "../src/app/tonight/when.ts";
import { getLocalNight, getNightOutlook } from "../src/app/space-weather/outlook.ts";
import { closestApproach, diameterRange, updatedAt } from "../src/components/approaches.ts";
import { scheduledLaunches } from "../src/components/launches.ts";
import { codes, confirmed, tentative } from "./fixtures/launches/snapshot.mjs";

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
const utc = (local) => new Date(local).toISOString().replace(".000", "");
const collected = (time) => utc(new Date(time - 60_000));
const launch = (id, local, changes) => confirmed(id, utc(local), changes);
const schedule = (rows, time = now) => scheduledLaunches({ updated_at: collected(time), launches: rows });
const pick = (rows, time = now, limit) => pickLaunches(schedule(rows, time), collected(time), time, getLocalNight(time), limit);
const ids = (launches) => launches.map(({ id }) => Number(id.slice(-12)));

test("confirmed times before the night ends lead, and the list is capped", () => {
	const rows = [
		tentative(1, utc("2026-12-26T23:00"), codes.hold, 1),
		launch(2, "2026-12-27T06:00"),
		launch(3, "2026-12-30T12:00"),
		launch(4, "2026-12-27T05:59"),
		launch(5, "2026-12-26T20:00"),
	];
	assert.deepEqual(ids(pick(rows).soon), [4]);
	assert.deepEqual(ids(pick(rows).shown), [4, 1, 2]);
	assert.deepEqual(pick([]), { shown: [], soon: [] });
	// In the morning, tonight still ends the following day.
	const morning = at("2026-12-26T07:00");
	assert.deepEqual(ids(pick([launch(6, "2026-12-26T10:00")], morning).soon), [6]);
});

test("the night that runs past midnight ends at 6 AM by the clock, also when the clocks change", () => {
	const early = at("2026-12-27T00:30");
	assert.deepEqual(ids(pick([launch(1, "2026-12-27T05:59"), launch(2, "2026-12-27T06:00")], early).soon), [1]);
	// The clocks go forward at 2 AM, so 10:00 UTC is 6 AM.
	const spring = at("2027-03-13T23:00");
	const rows = [confirmed(1, "2027-03-14T09:30:00Z"), confirmed(2, "2027-03-14T10:30:00Z")];
	assert.deepEqual(ids(pick(rows, spring).soon), [1]);
	// And back in November, when 11:00 UTC is 6 AM.
	const autumn = at("2027-11-06T23:00");
	const later = [confirmed(1, "2027-11-07T10:30:00Z"), confirmed(2, "2027-11-07T11:00:00Z")];
	assert.deepEqual(ids(pick(later, autumn).soon), [1]);
});

test("an old schedule puts nothing before tonight ends", () => {
	const rows = schedule([launch(1, "2026-12-27T01:00")]);
	const old = pickLaunches(rows, utc(new Date(now - 61 * 60_000)), now, night);
	assert.deepEqual(old.soon, []);
	assert.deepEqual(ids(old.shown), [1]);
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
