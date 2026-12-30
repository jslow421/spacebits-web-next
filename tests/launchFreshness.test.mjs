import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { outdatedSince, staleAfterMs } from "../src/components/launches.ts";
import { load, source } from "./load.mjs";

const require = createRequire(import.meta.url);
const collectedAt = "2026-12-29T14:00:00Z";
const collected = Date.parse(collectedAt);
const outdated = collected + staleAfterMs + 1;
const warning = "Launch data last updated Dec 29, 14:00 UTC . Times may have changed.";

const launch = {
	id: 6251,
	name: "Starlink (15-21)",
	date_str: "Dec 30",
	t0: "2026-12-30T12:00:00Z",
	win_open: null,
	win_close: null,
	provider: { name: "SpaceX" },
	vehicle: { name: "Falcon 9" },
	pad: { location: { name: "Vandenberg SFB", country: "United States" } },
	tags: [],
};

// A feed from before collected_at was added leaves the field out altogether.
const feed = (changes = { collected_at: collectedAt }) => ({ launches: { result: [launch] }, ...changes });

const textOf = (markup) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const warnings = (markup) => textOf(markup).split(warning).length - 1;

function render(file, { data, now, props }) {
	const { createElement } = require("react");
	const { renderToStaticMarkup } = require("react-dom/server");
	const stub = { __esModule: true, default: () => null };
	const hook = { data, isLoading: !data, error: false, retry() {} };
	const { default: Component } = load(join(source, file), {
		"next/dynamic": { __esModule: true, default: () => () => null },
		"next/image": stub,
		"next/link": {
			__esModule: true,
			default: ({ children, href }) => createElement("a", { href }, children),
		},
		// Both need a browser and have nothing to do with the schedule's age.
		"@/components/LaunchActions": stub,
		"@/components/VoyagerCard": stub,
		"@/components/useClock": { useClock: () => now },
		"@/components/useSpaceFeed": {
			useLaunches: () => hook,
			useNeo: () => ({ isLoading: true }),
		},
	});
	return renderToStaticMarkup(createElement(Component, props ?? { now }));
}

const views = [
	["homepage", "app/page.tsx", 2],
	["upcoming launches page", "app/upcominglaunches/page.tsx", 1],
	["Tonight page", "app/tonight/LaunchSection.tsx", 1],
];

test("is outdated only when collected more than two hours ago", () => {
	assert.equal(staleAfterMs, 2 * 60 * 60 * 1000);
	assert.equal(outdatedSince(collectedAt, collected + staleAfterMs), undefined);
	assert.equal(outdatedSince(collectedAt, collected - 60_000), undefined);
	assert.deepEqual(outdatedSince(collectedAt, outdated), {
		iso: "2026-12-29T14:00:00.000Z",
		text: "Dec 29, 14:00 UTC",
	});
});

test("trusts a schedule without a readable collection time", () => {
	for (const value of [undefined, null, "", "soon", "2026-12-29", "2026-12-29T14:00:00", 1798552800, {}]) {
		assert.equal(outdatedSince(value, outdated), undefined, String(value));
	}
});

test("waits for the clock and announces the warning unless told not to", () => {
	const component = "components/LaunchDataAge.tsx";
	const props = { collectedAt, now: outdated };
	assert.equal(render(component, { props: { ...props, now: undefined } }), "");
	assert.match(render(component, { props }), /^<p role="status"[^>]*>.*<time dateTime="2026-12-29T14:00:00.000Z">/);
	assert.doesNotMatch(render(component, { props: { ...props, announce: false } }), /role=/);
});

for (const [name, file, places] of views) {
	test(`warns on the ${name} and keeps the launches visible`, () => {
		const markup = render(file, { data: feed(), now: outdated });
		assert.equal(warnings(markup), places);
		assert.equal(markup.match(/<p role="status"[^>]*>Launch data/g).length, 1);
		assert.match(markup, /Starlink \(15-21\)/);
	});

	test(`leaves the ${name} unchanged while the schedule can be trusted`, () => {
		const without = render(file, { data: feed({}), now: outdated });
		assert.doesNotMatch(without, /Launch data last updated|text-amber/);
		assert.match(without, /Starlink \(15-21\)/);
		for (const data of [feed(), feed({ collected_at: "soon" })]) {
			const now = collected + staleAfterMs;
			assert.equal(render(file, { data, now }), render(file, { data: feed({}), now }));
		}
	});
}
