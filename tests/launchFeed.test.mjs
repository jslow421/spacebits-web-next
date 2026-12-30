import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { confirmed, now, snapshot } from "./fixtures/launches/snapshot.mjs";
import { load, source } from "./load.mjs";

const minute = 60_000;
const unavailable = { isAxiosError: true, response: { status: 503 } };

// Just enough of React to drive the schedule hook without a browser. A "page" is one component using it.
function setup(t, answers) {
	t.mock.timers.enable({ apis: ["Date", "setTimeout"], now });
	const listeners = new Map();
	const events = {
		addEventListener: (type, listener) => listeners.set(type, listener),
		removeEventListener: (type) => listeners.delete(type),
	};
	const previous = { window: globalThis.window, document: globalThis.document };
	t.after(() => Object.assign(globalThis, previous));
	globalThis.window = events;
	const tab = { ...events, visibilityState: "visible" };
	globalThis.document = tab;

	let page, index;
	const react = {
		useState(initial) {
			const slot = index++;
			const { state } = page;
			if (!(slot in state)) state[slot] = initial;
			return [state[slot], (value) => { state[slot] = typeof value === "function" ? value(state[slot]) : value; }];
		},
		useEffect(run, next) { page.effect = { run, next }; },
		useSyncExternalStore: () => true,
	};
	const requests = [];
	const axios = {
		__esModule: true,
		default: {
			isAxiosError: (error) => Boolean(error?.isAxiosError),
			async get(url, options) {
				requests.push({ url, options });
				const answer = answers.shift();
				if (answer.data !== undefined) return answer;
				throw answer;
			},
		},
	};
	const { useLaunches: launchSchedule } = load(join(source, "components/useSpaceFeed.ts"), { react, axios });

	const render = () => {
		index = 0;
		const result = launchSchedule();
		if (!page.dependencies || page.effect.next.some((value, i) => value !== page.dependencies[i])) {
			page.cleanup?.();
			page.dependencies = page.effect.next;
			page.cleanup = page.effect.run();
		}
		return result;
	};
	const settle = async () => {
		render();
		await new Promise(setImmediate);
		return render();
	};
	const open = () => {
		page?.cleanup?.();
		page = { state: [] };
		return render();
	};
	return { open, settle, render: () => render(), requests, listeners, document: tab };
}

test("a 503 or a bad body keeps the last schedule, and the next good one recovers", async (t) => {
	const first = snapshot();
	const newer = snapshot([confirmed(1, "2026-12-29T09:44:00Z")], "2026-12-26T12:15:00Z");
	const { open, settle, requests } = setup(t, [
		{ data: first }, unavailable, { data: { error: "Feed is temporarily unavailable." } }, { data: newer },
	]);

	assert.equal(open().isLoading, true);
	let feed = await settle();
	assert.deepEqual([feed.data, feed.failed], [first, false]);
	assert.equal(requests[0].url, "https://api.spacebits.net/upcoming-launches");
	assert.equal(requests[0].options.headers, undefined);

	// The page asks again once the cached response has expired.
	t.mock.timers.tick(5 * minute);
	feed = await settle();
	assert.deepEqual([feed.data, feed.failed], [first, true]);
	assert.equal(feed.retryAt, Date.now() + minute);

	// Nothing is sent during the cooldown.
	feed.retry();
	feed = await settle();
	assert.equal(requests.length, 2);
	assert.equal(feed.data, first);

	t.mock.timers.tick(minute);
	feed.retry();
	feed = await settle();
	assert.equal(requests.length, 3);
	assert.deepEqual([feed.data, feed.failed], [first, true]);

	feed.retry();
	feed = await settle();
	assert.deepEqual([feed.data, feed.failed, feed.retryAt], [newer, false, undefined]);
});

test("the schedule survives a failure on the next page", async (t) => {
	const first = snapshot();
	const { open, settle } = setup(t, [{ data: first }, unavailable]);
	open();
	await settle();
	assert.equal(open().data, first);
	const feed = await settle();
	assert.deepEqual([feed.data, feed.failed], [first, true]);
});

test("with nothing loaded, a failure is not an empty schedule", async (t) => {
	const { open, settle, listeners, requests } = setup(t, [{ isAxiosError: true }, { data: snapshot([]) }]);
	open();
	let feed = await settle();
	assert.deepEqual([feed.data, feed.failed, feed.isLoading], [undefined, true, false]);
	// Coming back online asks again without waiting.
	listeners.get("online")();
	feed = await settle();
	assert.equal(requests.length, 2);
	assert.deepEqual([feed.data.launches, feed.failed], [[], false]);
});

test("asks again when the tab is shown, once, and not during a cooldown", async (t) => {
	const first = snapshot();
	const { open, settle, render, requests, listeners, document } = setup(t, [{ data: first }, unavailable, { data: first }]);
	const show = (visibilityState) => {
		document.visibilityState = visibilityState;
		listeners.get("visibilitychange")();
	};
	open();
	await settle();

	show("hidden");
	await settle();
	assert.equal(requests.length, 1);

	// Coming back and reconnecting at the same moment make one request.
	show("visible");
	listeners.get("online")();
	let feed = await settle();
	assert.equal(requests.length, 2);
	assert.equal(feed.failed, true);

	show("visible");
	feed = await settle();
	assert.equal(requests.length, 2);
	assert.equal(feed.retryAt, now + minute);

	t.mock.timers.tick(minute);
	show("visible");
	feed = render();
	assert.equal(requests.length, 3);
	assert.equal(feed.checking, true);
	// Neither another press nor another glance restarts the request in flight.
	feed.retry();
	show("visible");
	feed = await settle();
	assert.equal(requests.length, 3);
	assert.deepEqual([feed.failed, feed.checking], [false, false]);
});
