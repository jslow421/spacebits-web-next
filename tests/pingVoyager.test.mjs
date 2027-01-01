import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { load, source } from "./load.mjs";

const { createPing, maxPingMessageLength, pingJourney, pingReceiptText, readSavedPing, updateSavedPing } =
	load(join(source, "app/deep-space/ping.ts"), {});

const asOfUtc = "2026-12-24T00:00:00Z";
const epoch = Date.parse(asOfUtc);
const hour = 60 * 60 * 1_000;
const sentAt = epoch + 8 * hour;
const estimate = {
	asOfUtc,
	distanceAu: 173.504137967130,
	oneWayLightTimeSeconds: 86_579.394861,
	sunRelativeSpeedKmS: 16.9175251,
};
const target = "voyager-1";
const privateMessage = "A private hello from Earth! 🔭";
const feed = { schemaVersion: 1, spacecraft: [{ id: target, estimate }] };

test("a ping freezes the exact light time, estimate epoch, target and message", () => {
	const mutableFeed = structuredClone(feed);
	const receipt = createPing(mutableFeed, target, ` ${privateMessage} `, sentAt);
	mutableFeed.spacecraft[0].estimate.oneWayLightTimeSeconds++;

	assert.deepEqual(receipt, {
		version: 1,
		id: target,
		message: privateMessage,
		sentAt,
		asOfUtc,
		distanceAu: estimate.distanceAu,
		oneWayLightTimeSeconds: estimate.oneWayLightTimeSeconds,
	});
});

test("only current estimates and nonblank bounded messages can start a ping", () => {
	for (const id of ["voyager-1", "voyager-2", "new-horizons"]) {
		const input = { schemaVersion: 1, spacecraft: [{ id, estimate }] };
		assert.equal(createPing(input, id, "Hello", epoch + 36 * hour)?.id, id);
		assert.equal(createPing(input, id, "Hello", epoch + 36 * hour + 1), undefined);
	}
	const earlier = { ...estimate, asOfUtc: "2026-12-23T00:00:00Z" };
	const partial = {
		schemaVersion: 1,
		spacecraft: [
			...feed.spacecraft,
			{ id: "voyager-2", estimate: earlier },
			{ id: "new-horizons", estimate: null },
		],
	};
	assert.equal(createPing(partial, "voyager-2", "Hello", sentAt), undefined);
	assert.equal(createPing(partial, "new-horizons", "Hello", sentAt), undefined);
	assert.equal(createPing(feed, target, "Hello", epoch - 1), undefined);
	assert.equal(createPing(null, target, "Hello", sentAt), undefined);
	assert.equal(createPing(feed, target, " ", sentAt), undefined);
	assert.equal(createPing(feed, target, "a".repeat(maxPingMessageLength + 1), sentAt), undefined);
	assert.equal(createPing(feed, target, "a".repeat(maxPingMessageLength), sentAt)?.message.length, maxPingMessageLength);
});

test("position, elapsed time and phase reach their boundaries even after a clock gap", () => {
	const receipt = createPing(feed, target, privateMessage, sentAt);
	const legMs = 1_000 * estimate.oneWayLightTimeSeconds;
	const arrivalAt = sentAt + legMs;
	const replyAt = sentAt + 2 * legMs;

	for (const now of [sentAt - 1, sentAt]) {
		const state = pingJourney(receipt, now);
		assert.equal(state.phase, "outbound");
		assert.equal(state.position, 0);
		assert.equal(state.roundTripProgress, 0);
	}
	const outbound = pingJourney(receipt, arrivalAt - 1);
	assert.equal(outbound.phase, "outbound");
	assert.equal(outbound.remainingMs, 1);
	assert.equal(outbound.arrivalAt, arrivalAt);
	assert.equal(outbound.replyAt, replyAt);

	const arrival = pingJourney(receipt, arrivalAt);
	assert.equal(arrival.phase, "returning");
	assert.ok(Math.abs(arrival.roundTripProgress - 0.5) < 1e-9);
	assert.ok(Math.abs(arrival.position - 1) < 1e-9);

	const returning = pingJourney(receipt, replyAt - legMs / 2);
	assert.equal(returning.phase, "returning");
	assert.ok(Math.abs(returning.roundTripProgress - 0.75) < 1e-9);
	assert.ok(Math.abs(returning.position - 0.5) < 1e-9);

	for (const now of [replyAt, replyAt + 24 * hour]) {
		const state = pingJourney(receipt, now);
		assert.equal(state.phase, "complete");
		assert.equal(state.position, 0);
		assert.equal(state.roundTripProgress, 1);
		assert.equal(state.remainingMs, 0);
	}
});

function mockStorage(raw = null) {
	return {
		localStorage: {
			getItem: () => raw,
			setItem: (_key, value) => { raw = value; },
			removeItem: () => { raw = null; },
		},
	};
}

test("a saved ping resumes using its original timestamps without the feed", () => {
	const storage = mockStorage();
	const receipt = createPing(feed, target, privateMessage, sentAt);
	const empty = readSavedPing(storage);
	assert.deepEqual(empty, { storage: "available" });
	assert.equal(updateSavedPing(storage, empty, receipt).status, "updated");
	const reloaded = readSavedPing(storage);

	assert.deepEqual(reloaded.receipt, receipt);
	assert.equal(reloaded.storage, "available");
	assert.equal(pingJourney(reloaded.receipt, sentAt + 48.5 * hour).phase, "complete");
	assert.equal(updateSavedPing(storage, reloaded, null).status, "updated");
	assert.deepEqual(readSavedPing(storage), { storage: "available" });
});

test("stale tabs cannot remove or replace a different saved ping", () => {
	const oldReceipt = createPing(feed, target, "First message", sentAt);
	const newReceipt = createPing(feed, target, "Second message", sentAt + 1);
	const ownDraft = createPing(feed, target, "Message drafted in the stale tab", sentAt + 2);
	const browser = mockStorage(JSON.stringify(oldReceipt));
	const staleReceipt = readSavedPing(browser);
	assert.equal(updateSavedPing(browser, staleReceipt, null).status, "updated");
	const staleEmpty = readSavedPing(browser);
	assert.equal(updateSavedPing(browser, staleEmpty, newReceipt).status, "updated");

	const expected = { status: "changed", saved: readSavedPing(browser) };
	assert.deepEqual(updateSavedPing(browser, staleReceipt, null), expected);
	assert.deepEqual(updateSavedPing(browser, staleEmpty, ownDraft), expected);
	assert.deepEqual(readSavedPing(browser).receipt, newReceipt);

	const blockedEmpty = { storage: "unavailable" };
	assert.deepEqual(updateSavedPing(browser, blockedEmpty, ownDraft), expected);
	assert.equal(updateSavedPing(browser, expected.saved, null).status, "updated");
});

test("clearing an invalid receipt checks that it has not been replaced", () => {
	const browser = mockStorage("invalid JSON");
	const stale = readSavedPing(browser);
	const receipt = createPing(feed, target, privateMessage, sentAt);
	assert.equal(updateSavedPing(browser, stale, receipt).status, "updated");

	assert.equal(updateSavedPing(browser, stale, null).status, "changed");
	assert.deepEqual(readSavedPing(browser).receipt, receipt);
});

test("malformed saved data and storage exceptions are safe to display", () => {
	const receipt = createPing(feed, target, privateMessage, sentAt);
	for (const value of [
		"{",
		"null",
		JSON.stringify({ ...receipt, id: "toString" }),
		JSON.stringify({ ...receipt, version: 2 }),
		JSON.stringify({ ...receipt, asOfUtc: "not valid" }),
		JSON.stringify({ ...receipt, oneWayLightTimeSeconds: 1e30 }),
		JSON.stringify({ ...receipt, message: " " }),
	]) {
		assert.equal(readSavedPing(mockStorage(value)).storage, "invalid");
	}

	const blocked = { get localStorage() { throw new Error("Access denied"); } };
	assert.deepEqual(readSavedPing(blocked), { storage: "unavailable" });
	const unavailable = readSavedPing(blocked);
	assert.equal(updateSavedPing(blocked, unavailable, receipt).status, "unavailable");
	assert.equal(updateSavedPing(blocked, unavailable, null).status, "unavailable");

	const full = mockStorage();
	full.localStorage.setItem = () => { throw new Error("Quota exceeded"); };
	assert.equal(updateSavedPing(full, readSavedPing(full), receipt).status, "unavailable");
});

test("the shareable receipt contains simulation details and leaves out the private message", () => {
	const text = pingReceiptText(createPing(feed, target, privateMessage, sentAt));
	assert.match(text, /Simulated ping to Voyager 1/);
	assert.match(text, /Started December 24, 2026 at 08:00 UTC/);
	assert.match(text, /Simulated arrival December 25, 2026 at 08:02 UTC/);
	assert.match(text, /Simulated reply December 26, 2026 at 08:05 UTC/);
	assert.match(text, /NASA\/JPL Horizons estimate from December 24, 2026 at 00:00 UTC/);
	assert.equal(text.includes(privateMessage), false);
	assert.equal(text.includes(encodeURIComponent(privateMessage)), false);
});
