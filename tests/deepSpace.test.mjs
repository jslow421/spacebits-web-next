import assert from "node:assert/strict";
import { test } from "node:test";
import { formatAu, formatKm, formatLightTime, formatUtc, isDeepSpaceFeed, readings } from "../src/components/deepSpace.ts";

const asOfUtc = "2026-12-24T00:00:00Z";
const epoch = Date.parse(asOfUtc);
const hour = 60 * 60 * 1000;
const voyager1 = {
	asOfUtc,
	distanceAu: 173.504137967130,
	oneWayLightTimeSeconds: 86579.394861,
	sunRelativeSpeedKmS: 16.9175251,
};
const voyager2 = {
	asOfUtc,
	distanceAu: 145.537278543076,
	oneWayLightTimeSeconds: 72623.7970194,
	sunRelativeSpeedKmS: 15.2626499,
};
const newHorizons = {
	asOfUtc,
	distanceAu: 67.3078941998908,
	oneWayLightTimeSeconds: 33586.9611954,
	sunRelativeSpeedKmS: 13.5710035,
};

test("orders the spacecraft and compares only the newest fresh epoch", () => {
	const earlier = { ...voyager2, asOfUtc: "2026-12-23T00:00:00Z" };
	const feed = {
		schemaVersion: 1,
		spacecraft: [
			{ id: "new-horizons", estimate: newHorizons },
			{ id: "voyager-2", estimate: earlier },
			{ id: "voyager-1", estimate: voyager1 },
		],
	};
	assert.deepEqual(readings(feed, epoch + 6 * hour), [
		{ id: "voyager-1", status: "current", estimate: voyager1 },
		{ id: "voyager-2", status: "earlier", estimate: earlier },
		{ id: "new-horizons", status: "current", estimate: newHorizons },
	]);
});

test("isolates invalid entries and ignores unfamiliar IDs", () => {
	const feed = {
		schemaVersion: 1,
		spacecraft: [
			null,
			{ id: "voyager-1", estimate: voyager1 },
			{ id: "voyager-2", estimate: { ...voyager2, distanceAu: Number.POSITIVE_INFINITY } },
			{ id: "voyager-2", estimate: { ...voyager2, oneWayLightTimeSeconds: 0 } },
			{ id: "voyager-2", estimate: { ...voyager2, sunRelativeSpeedKmS: "15.26" } },
			{ id: "voyager-2", estimate: { ...voyager2, asOfUtc: "2026-12-24" } },
			{ id: "voyager-2", estimate: { ...voyager2, asOfUtc: "2126-12-24T00:00:00Z" } },
			{ id: "new-horizons", estimate: null },
			{ id: "pioneer-10", estimate: { ...newHorizons, asOfUtc: "2026-12-24T01:00:00Z" } },
		],
	};
	assert.equal(isDeepSpaceFeed(feed), true);
	assert.deepEqual(readings(feed, epoch + 6 * hour), [
		{ id: "voyager-1", status: "current", estimate: voyager1 },
		{ id: "voyager-2", status: "missing" },
		{ id: "new-horizons", status: "missing" },
	]);
});

test("returns missing readings for empty, unavailable and unsupported payloads", () => {
	const emptyFeed = { schemaVersion: 1, spacecraft: [] };
	const unavailableFeed = { error: "Deep space estimates are temporarily unavailable." };
	const unsupportedFeed = { schemaVersion: 2, spacecraft: [{ id: "voyager-1", estimate: voyager1 }] };
	assert.equal(isDeepSpaceFeed(emptyFeed), true);
	for (const payload of [undefined, null, unavailableFeed, unsupportedFeed, { schemaVersion: 1, spacecraft: null }]) {
		assert.equal(isDeepSpaceFeed(payload), false);
	}
	for (const payload of [emptyFeed, undefined, unavailableFeed, unsupportedFeed]) {
		assert.deepEqual(readings(payload, epoch), [
			{ id: "voyager-1", status: "missing" },
			{ id: "voyager-2", status: "missing" },
			{ id: "new-horizons", status: "missing" },
		]);
	}
});

test("retains stale numbers through seven days and then hides them", () => {
	const feed = { schemaVersion: 1, spacecraft: [{ id: "voyager-1", estimate: voyager1 }] };
	assert.deepEqual(readings(feed, epoch + 36 * hour)[0], {
		id: "voyager-1",
		status: "current",
		estimate: voyager1,
	});
	for (const now of [epoch + 36 * hour + 1, epoch + 7 * 24 * hour]) {
		assert.deepEqual(readings(feed, now)[0], { id: "voyager-1", status: "stale", estimate: voyager1 });
	}
	assert.deepEqual(readings(feed, epoch + 7 * 24 * hour + 1)[0], {
		id: "voyager-1",
		status: "expired",
		asOfUtc,
	});
});

test("formats the estimates in UTC and rounds only for display", () => {
	assert.equal(formatUtc(asOfUtc), "December 24, 2026 at 00:00 UTC");
	assert.equal(formatAu(voyager1.distanceAu), "173.50 AU");
	assert.equal(formatKm(1), "149,597,871 km");
	assert.equal(formatKm(voyager1.distanceAu), "25,955,849,598 km");
	assert.equal(formatLightTime(voyager1.oneWayLightTimeSeconds), "24 hours 3 minutes");
	assert.equal(formatLightTime(voyager2.oneWayLightTimeSeconds), "20 hours 10 minutes");
	assert.equal(formatLightTime(newHorizons.oneWayLightTimeSeconds), "9 hours 20 minutes");
	assert.equal(formatLightTime(86400), "24 hours 0 minutes");
	assert.equal(formatLightTime(3601), "1 hour 0 minutes");
	assert.equal(formatLightTime(3660), "1 hour 1 minute");
	assert.equal(formatLightTime(59), "0 hours 1 minute");
	assert.equal(formatLightTime(7171), "2 hours 0 minutes");
});
