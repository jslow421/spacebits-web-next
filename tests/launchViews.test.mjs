import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { staleAfterMs } from "../src/components/launches.ts";
import { codes, confirmed, now, snapshot, tentative, updatedAt, uuid } from "./fixtures/launches/snapshot.mjs";
import { load, source } from "./load.mjs";

const require = createRequire(import.meta.url);
const React = require("react");
const stale = Date.parse(updatedAt) + staleAfterMs + 1;

const textOf = (markup) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

const state = (changes = {}) => ({
	data: snapshot(), isLoading: false, failed: false, offline: false, retryAt: undefined, retry() {}, ...changes,
});

function render(file, { feed = state(), at = now, props, hash = "", legacy } = {}) {
	const { renderToStaticMarkup } = require("react-dom/server");
	const stub = { __esModule: true, default: () => null };
	const { default: Component } = load(join(source, file), {
		react: { ...React, useSyncExternalStore: () => hash },
		"next/dynamic": { __esModule: true, default: () => () => null },
		"next/image": stub,
		"next/link": {
			__esModule: true,
			default: ({ children, href }) => React.createElement("a", { href }, children),
		},
		"@/components/VoyagerCard": stub,
		"@/components/useClock": { useClock: () => at },
		"@/components/useSpaceFeed": {
			useLaunches: () => feed,
			useLegacyLaunches: () => legacy,
			useNeo: () => ({ isLoading: true }),
		},
	});
	// Share and calendar links are built from the page's own address.
	globalThis.window = { location: { origin: "https://www.spacebits.net" } };
	try {
		return renderToStaticMarkup(React.createElement(Component, props ?? { now: at }));
	} finally {
		delete globalThis.window;
	}
}

const views = [
	["homepage", "app/page.tsx"],
	["upcoming launches page", "app/upcominglaunches/page.tsx"],
	["Tonight page", "app/tonight/LaunchSection.tsx"],
];

for (const [name, file] of views) {
	test(`shows the schedule, its age and its credit on the ${name}`, () => {
		const markup = render(file);
		const text = textOf(markup);
		assert.match(text, /Mission 1/);
		assert.match(text, /Dec 28, 2026/);
		assert.match(text, /09:44 UTC/);
		assert.match(text, /Go for launch/);
		assert.match(text, /Schedule updated Dec 26, 2026, 12:00 UTC/);
		assert.match(markup, /href="https:\/\/thespacedevs\.com\/llapi"/);
		assert.doesNotMatch(text, /more than an hour old|unavailable|offline|RocketLaunch/);
	});

	test(`keeps launches on the ${name} and says why they may be wrong`, () => {
		assert.match(textOf(render(file, { at: stale })), /Mission 1.*|more than an hour old/);
		assert.match(textOf(render(file, { at: stale })), /more than an hour old\. Times may have changed/);
		for (const [changes, message] of [
			[{ failed: true }, /couldn’t be refreshed\. Showing the last one loaded/],
			[{ offline: true }, /You’re offline\. Showing the last schedule loaded/],
		]) {
			const text = textOf(render(file, { feed: state(changes) }));
			assert.match(text, message);
			assert.match(text, /Mission 1/);
		}
	});

	test(`tells loading, empty, offline and unavailable apart on the ${name}`, () => {
		const nothing = { data: undefined };
		const said = (changes) => textOf(render(file, { feed: state(changes) }));
		assert.match(said({ ...nothing, isLoading: true }), /Loading launch schedule/);
		assert.match(said({ data: snapshot([]) }), /No upcoming launches listed/);
		const down = said({ ...nothing, failed: true });
		assert.match(down, /unavailable right now.*Try again/);
		assert.doesNotMatch(down, /No upcoming launches/);
		assert.match(said({ ...nothing, failed: true, offline: true }), /You’re offline, so the launch schedule can’t be loaded/);
		assert.match(said({ ...nothing, failed: true, retryAt: now + 60_000 }), /Try again in 60s/);
	});

	test(`copes with a launch that has only a name on the ${name}`, () => {
		const bare = tentative(1, "2027-01-31T00:00:00Z", null, 99, { name: "Untitled".repeat(20) });
		const markup = render(file, { feed: state({ data: snapshot([bare]) }) });
		assert.match(textOf(markup), /Date TBD.*Time TBD|Time TBD.*Date TBD/);
		assert.match(textOf(markup), /Status unknown/);
		assert.doesNotMatch(markup, /null|undefined|NaN|>\s*·\s*</);
	});
}

test("counts down only to a confirmed time in a current schedule", () => {
	assert.match(render("app/page.tsx"), /role="timer"/);
	assert.doesNotMatch(render("app/page.tsx", { at: stale }), /role="timer"/);
	const held = snapshot([tentative(1, "2026-12-28T09:44:00Z", codes.hold, 1), confirmed(2, "2026-12-29T00:00:00Z")]);
	const markup = render("app/page.tsx", { feed: state({ data: held }) });
	assert.doesNotMatch(markup, /role="timer"/);
	assert.match(textOf(markup), /Next launch Tentative 1.*On hold/);
});

test("offers calendar links only while the schedule is current, and sharing always", () => {
	const current = render("app/upcominglaunches/page.tsx");
	assert.match(current, /Add to calendar/);
	assert.match(current, /Google Calendar/);
	const old = render("app/upcominglaunches/page.tsx", { at: stale });
	assert.doesNotMatch(old, /Add to calendar|Google Calendar/);
	assert.match(textOf(old), /Share Falcon 9 Block 5 \| Mission 1/);
});

test("shows zero probability and weather concerns", () => {
	const data = snapshot([confirmed(1, undefined, { probability: 0, weather_concerns: "High winds" })]);
	const text = textOf(render("app/upcominglaunches/page.tsx", { feed: state({ data }) }));
	assert.match(text, /Launch probability: 0%/);
	assert.match(text, /Weather concerns: High winds/);
});

test("marks the launch a UUID link names, and says when it isn't listed", () => {
	const data = snapshot([confirmed(1), confirmed(2)]);
	const page = (hash, at = now) => render("app/upcominglaunches/page.tsx", { feed: state({ data }), hash, at });
	const found = page(`#launch-${uuid(2)}`);
	assert.match(found, new RegExp(`id="launch-${uuid(2)}"[^>]*aria-current="location"`));
	assert.equal(found.match(/aria-current/g).length, 1);
	assert.doesNotMatch(found, /isn’t in this schedule/);
	const missing = page(`#launch-${uuid(9)}`);
	assert.match(missing, /isn’t in this schedule/);
	assert.doesNotMatch(missing, /aria-current/);
});

const legacyFeed = {
	data: { launches: { result: [{ id: 6251, name: "Starlink (15-21)", date_str: "Dec 28", t0: "2026-12-28T09:44Z" }] } },
	isLoading: false, error: false, retry() {},
};
const legacyLink = (legacy, id = "6251") => render("components/LegacyLaunchLink.tsx", { legacy, props: { id, now } });

test("keeps a numeric link working while its schedule has the launch", () => {
	const text = textOf(legacyLink(legacyFeed));
	assert.match(text, /The launch in your link Starlink \(15-21\) Dec 28, 09:44 UTC/);
	assert.equal(text.match(/Dec 28/g).length, 1);
	assert.match(text, /RocketLaunch\.Live/);
});

test("says an old link has expired instead of picking another flight", () => {
	const markup = legacyLink(legacyFeed, "6000");
	assert.match(textOf(markup), /This launch link has expired\. See the current schedule/);
	assert.match(markup, /href="#launch-list"/);
	assert.doesNotMatch(markup, /Starlink/);
});

test("doesn't call an old link expired when it couldn't be checked", () => {
	const text = textOf(legacyLink({ data: undefined, isLoading: false, error: true, retry() {} }));
	assert.match(text, /couldn’t be checked right now.*Try again/);
	assert.doesNotMatch(text, /expired/);
});

test("reads the old feed only for a numeric link", () => {
	const legacy = { ...legacyFeed };
	const page = (hash) => render("app/upcominglaunches/page.tsx", { hash, legacy });
	assert.match(page("#launch-6251"), /The launch in your link/);
	for (const hash of ["", `#launch-${uuid(1)}`, "#launch-list"]) {
		// The hook has nothing to answer with here, so calling it would throw.
		render("app/upcominglaunches/page.tsx", { hash, legacy: undefined });
	}
});

// Calls a component as a function, so that its handlers can be run against stand-in elements.
function retryButton(file, mocks, props) {
	const focused = [];
	const region = { current: { focus: () => focused.push("status") } };
	const { default: Component } = load(join(source, file), {
		react: { ...React, useRef: () => region, useState: (initial) => [initial, () => {}] },
		...mocks,
	});
	const find = (node) => Array.isArray(node) ? node.map(find).find(Boolean)
		: node?.type?.name === "FeedRetry" ? node : node?.props && find(node.props.children);
	const element = find(Component(props));
	return { button: element.type(element.props), focused };
}

test("keeps focus on the status when an old link is checked again", () => {
	let retries = 0;
	const { button, focused } = retryButton("components/LegacyLaunchLink.tsx", {
		"@/components/useSpaceFeed": {
			useLegacyLaunches: () => ({ data: undefined, isLoading: false, error: true, retry: () => retries++ }),
		},
	}, { id: "6251", now });
	button.props.onClick();
	assert.deepEqual([focused, retries], [["status"], 1]);
	assert.match(legacyLink({ data: undefined, isLoading: false, error: true, retry() {} }), /<div role="status" tabindex="-1">/i);
});

test("shows that the schedule is being asked for again, and takes no second press", () => {
	const feed = state({ data: undefined, failed: true, checking: true });
	const markup = render("app/upcominglaunches/page.tsx", { feed });
	assert.match(markup, /<button[^>]*aria-disabled="true"[^>]*>Checking…<\/button>/);
	assert.doesNotMatch(markup, /<button[^>]* disabled=""/);
	assert.match(markup, /<p class="sr-only">Checking…<\/p>/);
	assert.doesNotMatch(render("app/upcominglaunches/page.tsx", { feed: state({ failed: true }) }), /Checking|aria-disabled="/);

	const { button } = retryButton("components/LaunchFeedStatus.tsx", {}, { feed, launches: [], empty: false, now });
	assert.equal(button.props.onClick, undefined);
});
