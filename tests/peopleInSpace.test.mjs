import assert from "node:assert/strict";
import { test } from "node:test";
import {
	daysOnFlight, formatDays, formatUpdateTime, isPeopleFeed, isStale, parseTime, personDetails, staleAfterMs,
	stationName,
} from "../src/app/peopleinspace/feed.ts";

const snapshot = () => ({
	update_time: "2026-12-26 03:05:23 +0000",
	people: [{ name: "Jessica Watkins", craft: "ISS" }, { name: "Tang Hongbo", craft: "Unknown" }],
});

test("accepts the feed, including unknown craft and fields added later", () => {
	const data = snapshot();
	assert.equal(isPeopleFeed(data), true);
	assert.equal(isPeopleFeed({ ...data, source: "new", people: [{ ...data.people[0], agency: "NASA" }] }), true);
	assert.equal(isPeopleFeed({ people: data.people }), true);
	assert.equal(isPeopleFeed({ ...data, update_time: "soon" }), true);
});

test("rejects empty and malformed bodies", () => {
	for (const invalid of [
		undefined,
		null,
		"",
		"<html>Service unavailable</html>",
		{},
		{ message: "Internal server error" },
		{ ...snapshot(), people: [] },
		{ ...snapshot(), people: "ISS" },
		{ ...snapshot(), people: [null] },
		{ ...snapshot(), people: [{ craft: "ISS" }] },
		{ ...snapshot(), people: [{ name: " ", craft: "ISS" }] },
	]) assert.equal(isPeopleFeed(invalid), false);
});

test("names the station, or says they are elsewhere in orbit", () => {
	assert.equal(stationName({ name: "A", craft: "Tiangong" }), "Tiangong");
	for (const craft of ["Unknown", undefined, null, "", "  ", 7, {}]) {
		assert.equal(stationName({ name: "A", craft }), "Elsewhere in orbit");
	}
});

test("parses the feed time and its offset", () => {
	const expected = Date.UTC(2026, 11, 26, 3, 5, 23);
	for (const value of [
		"2026-12-26 03:05:23 +0000",
		"2026-12-26 05:05:23 +0200",
		"2026-12-25 22:35:23 -04:30",
		"2026-12-26T03:05:23Z",
		"2026-12-26 03:05:23.123456789 UTC",
	]) assert.equal(parseTime(value), expected, value);
});

test("ignores a missing or unparseable time", () => {
	for (const value of [
		undefined, null, 1798254323, "", "yesterday", "2026-12-26", "2026-12-26 03:05:23", "2026-13-26 03:05:23 +0000",
	]) assert.equal(parseTime(value), undefined, String(value));
});

test("treats a snapshot as stale only after six hours", () => {
	const updated = parseTime(snapshot().update_time);
	assert.equal(staleAfterMs, 6 * 60 * 60 * 1000);
	assert.equal(isStale(updated, updated + staleAfterMs), false);
	assert.equal(isStale(updated, updated + staleAfterMs + 1), true);
	assert.equal(isStale(updated, updated - 60_000), false);
});

test("formats the update time in UTC", () => {
	assert.match(formatUpdateTime(parseTime(snapshot().update_time)), /^Dec 26, 2026, 3:05\sAM UTC$/);
});

const now = Date.parse("2026-12-25T12:00:00Z");
const bare = { name: "Jessica Watkins", craft: "ISS" };
const full = {
	...bare,
	agency: "NASA",
	nationality: "American",
	days_in_space: 255,
	launched_at: "2026-10-01T15:10:06Z",
};
const lines = (person, ...at) =>
	personDetails(person, at.length ? at[0] : now).map((group) => group.map(({ label, value }) => `${label}: ${value}`));

test("counts whole days since launch", () => {
	for (const [launched_at, days] of [
		["2026-12-25T12:00:00Z", 0],
		["2026-12-24T12:00:01Z", 0],
		["2026-12-24T12:00:00Z", 1],
		["2026-10-01T15:10:06Z", 84],
		["2026-10-01T17:10:06+02:00", 84],
	]) assert.equal(daysOnFlight({ ...bare, launched_at }, now), days, launched_at);
});

test("gives no flight days for an unusable or future launch time", () => {
	for (const launched_at of [
		undefined, null, "", "  ", "soon", "7", "2026-10-01", "2026-10-01T15:10:06", 1791000000, {},
		"2026-12-25T12:00:01Z",
	]) assert.equal(daysOnFlight({ ...bare, launched_at }, now), undefined, String(launched_at));
});

test("writes one day and large totals", () => {
	assert.deepEqual([0, 1, 2, 1111].map(formatDays), ["0 days", "1 day", "2 days", "1,111 days"]);
});

test("lists who a person is and how long they have been up, in order", () => {
	assert.deepEqual(lines(full), [
		["Agency: NASA", "Nationality: American"],
		["This flight: 84 days", "Career: 255 days"],
	]);
	assert.deepEqual(lines({ ...bare, nationality: " American / Canadian " }), [["Nationality: American / Canadian"]]);
});

test("never gives a career shorter than the current flight", () => {
	for (const days_in_space of [0, 83]) {
		assert.deepEqual(lines({ ...bare, days_in_space, launched_at: "2026-10-01T11:00:00Z" }), [
			["This flight: 85 days", "Career: 85 days"],
		]);
	}
});

test("has nothing to add to a name and station", () => {
	assert.deepEqual(lines(bare), []);
});

test("leaves out wrong types and blanks", () => {
	for (const value of [undefined, null, "", "  ", NaN, Infinity, -1, 1.5, true, [], {}, ["NASA"]]) {
		const person = { ...bare, agency: value, nationality: value, days_in_space: value, launched_at: value };
		assert.deepEqual(lines(person), [], String(value));
	}
	assert.deepEqual(lines({ ...bare, agency: 7, days_in_space: "255" }), []);
});

test("keeps each figure that stands on its own", () => {
	for (const [fields, line] of [
		[{ agency: "NASA" }, "Agency: NASA"],
		[{ days_in_space: 0 }, "Career: 0 days"],
		[{ launched_at: "2026-12-24T12:00:00Z" }, "This flight: 1 day"],
	]) assert.deepEqual(lines({ ...bare, ...fields }), [[line]]);
});

test("shows the career total alone until the clock is known or the launch has passed", () => {
	const expected = [["Agency: NASA", "Nationality: American"], ["Career: 255 days"]];
	assert.deepEqual(lines(full, undefined), expected);
	assert.deepEqual(lines(full, Date.parse("2026-09-01T00:00:00Z")), expected);
});
