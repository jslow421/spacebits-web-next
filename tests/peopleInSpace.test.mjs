import assert from "node:assert/strict";
import { test } from "node:test";
import {
	craftName, formatUpdateTime, isPeopleFeed, isStale, parseUpdateTime, staleAfterMs,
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

test("labels a missing or unusable craft as unknown", () => {
	assert.equal(craftName({ name: "A", craft: "Tiangong" }), "Tiangong");
	for (const craft of [undefined, null, "", "  ", 7, {}]) {
		assert.equal(craftName({ name: "A", craft }), "Unknown");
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
	]) assert.equal(parseUpdateTime(value), expected, value);
});

test("ignores a missing or unparseable time", () => {
	for (const value of [
		undefined, null, 1798254323, "", "yesterday", "2026-12-26", "2026-12-26 03:05:23", "2026-13-26 03:05:23 +0000",
	]) assert.equal(parseUpdateTime(value), undefined, String(value));
});

test("treats a snapshot as stale only after six hours", () => {
	const updated = parseUpdateTime(snapshot().update_time);
	assert.equal(staleAfterMs, 6 * 60 * 60 * 1000);
	assert.equal(isStale(updated, updated + staleAfterMs), false);
	assert.equal(isStale(updated, updated + staleAfterMs + 1), true);
	assert.equal(isStale(updated, updated - 60_000), false);
});

test("formats the update time in UTC", () => {
	assert.match(formatUpdateTime(parseUpdateTime(snapshot().update_time)), /^Dec 26, 2026, 3:05\sAM UTC$/);
});
