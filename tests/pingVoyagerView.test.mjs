import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { load, source } from "./load.mjs";

const require = createRequire(import.meta.url);
const React = require("react");
const jsxRuntime = require("react/jsx-runtime");
const { renderToStaticMarkup } = require("react-dom/server");
const { createPing } = load(join(source, "app/deep-space/ping.ts"), {});
const { readings } = load(join(source, "components/deepSpace.ts"), {});

const asOfUtc = "2026-12-24T00:00:00Z";
const now = Date.parse("2026-12-24T08:00:00Z");
const storageKey = "spacebits.ping-voyager";
const id = "voyager-1";
const data = {
	schemaVersion: 1,
	spacecraft: [{ id, estimate: { asOfUtc, distanceAu: 173.5, oneWayLightTimeSeconds: 86_579.394861, sunRelativeSpeedKmS: 16.92 } }],
};
const receipt = (message) => createPing(data, id, message, now - 1_000);

// Keep component state between renders and capture event handlers from the same elements
// that render to HTML. The component and its storage helper both run unchanged.
function mount(t, { initial, locks = true, failClear = false } = {}) {
	t.mock.timers.enable({ apis: ["Date"], now });
	const values = [];
	let index;
	let controls;
	const capture = (factory) => (type, props, key) => {
		if (type === "form" || type === "textarea" || type === "button") controls.push({ type, props });
		return factory(type, props, key);
	};
	const { default: PingVoyager } = load(join(source, "app/deep-space/ping-voyager.tsx"), {
		react: {
			...React,
			useState(initialValue) {
				const slot = index++;
				if (!(slot in values)) values[slot] = typeof initialValue === "function" ? initialValue() : initialValue;
				return [values[slot], (next) => { values[slot] = typeof next === "function" ? next(values[slot]) : next; }];
			},
		},
		"react/jsx-runtime": { ...jsxRuntime, jsx: capture(jsxRuntime.jsx), jsxs: capture(jsxRuntime.jsxs) },
	});

	const storage = new Map(initial ? [[storageKey, JSON.stringify(initial)]] : []);
	globalThis.window = {
		navigator: { locks: locks ? { request: async (name, { mode }, run) => run({ name, mode }) } : undefined },
		localStorage: {
			getItem: (key) => storage.get(key) ?? null,
			setItem: (key, value) => storage.set(key, value),
			removeItem(key) {
				if (failClear) throw new Error("Storage denied");
				storage.delete(key);
			},
		},
	};
	t.after(() => { delete globalThis.window; });

	function render() {
		index = 0;
		controls = [];
		return renderToStaticMarkup(React.createElement(PingVoyager, { now, data, estimates: readings(data, now), loading: false }));
	}

	function control(type, matches = () => true) {
		render();
		const element = controls.find((entry) => entry.type === type && matches(entry.props));
		assert.ok(element, `Expected ${type} control`);
		return element.props;
	}

	const draft = () => control("textarea", ({ id }) => id === "ping-message");
	async function send(message) {
		draft().onChange({ target: { value: message } });
		control("form").onSubmit({ preventDefault() {} });
		await new Promise(setImmediate);
	}
	async function clear() {
		control("button", ({ children }) => children === "Clear ping").onClick();
		await new Promise(setImmediate);
	}
	return { render, storage, draft, send, clear };
}

test("an unavailable save shows the simulated receipt and explains that it will not persist", async (t) => {
	const view = mount(t, { locks: false });
	assert.doesNotMatch(view.render(), /Saving is unavailable/);
	await view.send("Message kept for this visit");
	const markup = view.render();
	assert.match(markup, /Message kept for this visit/);
	assert.match(markup, /Simulated signal outbound/);
	assert.match(markup, /role="status"[^>]*>Saving is unavailable\. A ping can run while this page stays open\./);
	assert.equal(view.storage.has(storageKey), false);
});

test("a failed clear keeps the saved receipt and offers a way to recover", async (t) => {
	const saved = receipt("Message still saved");
	const view = mount(t, { initial: saved, failClear: true });
	await view.clear();
	const markup = view.render();
	assert.match(markup, /Message still saved/);
	assert.match(markup, /role="status"[^>]*>Couldn’t clear the saved ping\. Try again or clear this site’s data in your browser settings\./);
	assert.deepEqual(JSON.parse(view.storage.get(storageKey)), saved);
});

test("a stale send shows the latest receipt and restores the unsent draft after clear", async (t) => {
	const view = mount(t);
	view.render();
	const newer = receipt("Message from the other tab");
	view.storage.set(storageKey, JSON.stringify(newer));

	await view.send("Draft from this tab");
	const markup = view.render();
	assert.match(markup, /Message from the other tab/);
	assert.match(markup, /role="status"[^>]*>The saved ping changed\./);
	assert.doesNotMatch(markup, /Draft from this tab/);
	assert.deepEqual(JSON.parse(view.storage.get(storageKey)), newer);

	await view.clear();
	assert.equal(view.draft().value, "Draft from this tab");
	assert.equal(view.storage.has(storageKey), false);
});
