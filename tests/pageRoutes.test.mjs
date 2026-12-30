import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { launchHref } from "../src/components/launches.ts";

const filename = new URL("../cloudfront/SpaceBitsWebPageRoutes.js", import.meta.url);
const source = readFileSync(filename, "utf8");
const handler = runInNewContext(source + "\nhandler;", {}, { filename: filename.pathname });

function checkRequest(method, uri, expectedUri) {
	const request = {
		method,
		uri,
		querystring: { view: { value: "wide", multiValue: [{ value: "wide" }, { value: "detail" }] } },
		headers: { host: { value: "www.spacebits.net" } },
		cookies: { layout: { value: "wide" } },
	};
	const expected = { ...structuredClone(request), uri: expectedUri };
	const event = { context: { eventType: "viewer-request" }, request };

	assert.strictEqual(handler(event), request);
	assert.deepEqual(request, expected);
}

test("rewrites GET and HEAD requests for current and future page routes", () => {
	for (const method of ["GET", "HEAD"]) {
		for (const route of [
			"/neo",
			"/upcominglaunches",
			"/peopleinspace",
			"/deep-space",
			"/iss",
			"/space-weather",
			"/tonight",
			"/future-page",
			"/missions/archive/voyager",
			"/archive/2026.12/voyager",
			"/missions/r%C3%A9sum%C3%A9",
			"/api-guide",
		]) {
			checkRequest(method, route, route + ".html");
			checkRequest(method, route + "/", route + ".html");
		}
	}
});

test("preserves the homepage, file requests and reserved paths", () => {
	for (const uri of [
		"/",
		"/index.html",
		"/deep-space.html",
		"/deep-space.txt",
		"/deep-space%2Etxt",
		"/deep-space.txt/",
		"/rockets/falcon9.jpg",
		"/_next/static/chunks/main.js",
		"/_next/static/chunks/runtime",
		"/_next",
		"/.well-known/acme-challenge/token",
		"/.well-known/",
		"/api/status",
		"/api",
	]) {
		checkRequest("GET", uri, uri);
	}
});

test("preserves non-page methods and ambiguous paths", () => {
	for (const method of ["POST", "PUT", "DELETE", "OPTIONS"]) {
		checkRequest(method, "/deep-space/", "/deep-space/");
	}
	for (const uri of [
		"//deep-space",
		"/deep-space//",
		"/missions//voyager",
		"/missions/../voyager",
		"/missions/./voyager",
		"/missions/.%2e/voyager",
		"/missions/%2e%2E/voyager",
		"/missions%2Fvoyager",
		"/missions%5cvoyager",
		"/missions\\voyager",
	]) {
		checkRequest("GET", uri, uri);
	}
});

test("a shared launch link reaches the launches page", () => {
	// Browsers keep the fragment to themselves, so only the path is requested.
	const { pathname, hash } = new URL(launchHref("00000000-0000-4000-8000-000000000001"), "https://www.spacebits.net");
	assert.equal(hash, "#launch-00000000-0000-4000-8000-000000000001");
	checkRequest("GET", pathname, "/upcominglaunches.html");
});
