import assert from "node:assert/strict";
import { test } from "node:test";
import { availableProduct, isEarlierForecast, isWeatherFeed } from "../src/app/space-weather/feed.ts";
import { describeKp, formatLocalTime, getCurrentConditions, getLocalNight, getNightOutlook } from "../src/app/space-weather/outlook.ts";
import { decodeGrid, gridIndex, mapCenter, project, summarizeHemisphere, unproject } from "../src/app/space-weather/polar.ts";
import { cells, hour, period, snapshot } from "./fixtures/weather/snapshot.mjs";

function withTimeZone(timeZone, callback) {
	const previous = process.env.TZ;
	process.env.TZ = timeZone;
	try {
		callback();
	} finally {
		if (previous === undefined) delete process.env.TZ;
		else process.env.TZ = previous;
	}
}

test("validates v1 and accepts either product independently", () => {
	const data = snapshot();
	assert.equal(isWeatherFeed(data), true);
	assert.equal(isWeatherFeed({ ...data, geomagnetic: null }), true);
	assert.equal(isWeatherFeed({ ...data, aurora: null }), true);

	const invalidGrid = Buffer.alloc(360 * 181);
	invalidGrid[654] = 101;

	for (const invalid of [
		undefined,
		{ ...data, schemaVersion: 2 },
		{ ...data, aurora: undefined },
		{ ...data, aurora: { ...data.aurora, expiresAtUtc: "2026-02-31T07:00:00Z" } },
		{ ...data, geomagnetic: { ...data.geomagnetic, series: [...data.geomagnetic.series].reverse() } },
		{ ...data, geomagnetic: { ...data.geomagnetic, series: [period("2026-12-25T03:00:00Z", -1, "estimated")] } },
		{ ...data, geomagnetic: { ...data.geomagnetic, series: [period("2026-12-25T03:00:00Z", 0, "observed", "G0")] } },
		{ ...data, aurora: { ...data.aurora, grid: { ...data.aurora.grid, longitudeCount: 359 } } },
		{ ...data, aurora: { ...data.aurora, grid: { ...data.aurora.grid, valuesBase64: "?" } } },
		{ ...data, aurora: { ...data.aurora, grid: { ...data.aurora.grid, valuesBase64: invalidGrid.toString("base64") } } },
	]) assert.equal(isWeatherFeed(invalid), false);
});

test("labels an elapsed aurora target and expires each product at its own cutoff", () => {
	const { aurora, geomagnetic } = snapshot();
	const target = Date.parse(aurora.forecastTimeUtc);
	const auroraExpiry = Date.parse(aurora.expiresAtUtc);
	const geomagneticExpiry = Date.parse(geomagnetic.expiresAtUtc);

	assert.equal(isEarlierForecast(aurora, target), false);
	assert.equal(isEarlierForecast(aurora, target + 1), true);
	assert.equal(availableProduct(aurora, auroraExpiry - 1), aurora);
	assert.equal(availableProduct(aurora, auroraExpiry), undefined);
	assert.equal(availableProduct(geomagnetic, auroraExpiry), geomagnetic);
	assert.equal(availableProduct(geomagnetic, geomagneticExpiry), undefined);
	assert.equal(availableProduct(null, target), undefined);
	assert.equal(availableProduct(geomagnetic, undefined), undefined);
});

test("selects the latest observation and active estimate, marking observations delayed after six hours", () => {
	const { geomagnetic } = snapshot();
	const quiet = geomagnetic.series[1];
	const estimate = geomagnetic.series[2];
	const storm = geomagnetic.series[3];
	const now = Date.parse("2026-12-25T05:00:00Z");

	assert.deepEqual(getCurrentConditions(geomagnetic, now), { observed: quiet, activeEstimate: estimate, delayed: false });
	assert.deepEqual(getCurrentConditions(geomagnetic, Date.parse("2026-12-25T06:00:00Z")), {
		observed: quiet, activeEstimate: storm, delayed: true,
	});
	assert.equal(getCurrentConditions(geomagnetic, Date.parse("2026-12-24T22:00:00Z")).observed.kp, 5.67);
	assert.equal(getCurrentConditions(geomagnetic, Date.parse("2026-12-24T17:59:59Z")).observed, undefined);
	assert.equal(describeKp(quiet), "Quiet geomagnetic conditions");
	assert.equal(describeKp(estimate), "Elevated geomagnetic activity");
	assert.equal(describeKp(storm), "Minor geomagnetic storm");
	assert.equal(describeKp(geomagnetic.series[0]), "Moderate geomagnetic storm");
});

test("projects both poles, wraps longitudes eastward and decodes the latitude-major grid", () => {
	const values = decodeGrid(snapshot().aurora.grid);
	assert.equal(values.length, 65_160);
	assert.equal(gridIndex(-90, 0), 0);
	assert.equal(gridIndex(90, 359), 65_159);
	assert.equal(gridIndex(0, 0), 32_400);
	assert.equal(gridIndex(70, -1), gridIndex(70, 359));
	assert.equal(gridIndex(70, 360), gridIndex(70, 0));
	assert.equal(gridIndex(0, -180), gridIndex(0, 180));

	for (const [latitude, longitude, value] of cells) {
		if (!latitude) continue;
		const hemisphere = latitude > 0 ? "north" : "south";
		const { x, y } = project(latitude, longitude, hemisphere);
		const coordinate = unproject(x, y, hemisphere);
		assert.equal(values[gridIndex(coordinate.latitude, coordinate.longitude)], value);
	}

	assert.deepEqual(unproject(mapCenter, mapCenter, "north"), { latitude: 90, longitude: 0 });
	assert.equal(unproject(mapCenter, mapCenter, "south").latitude, -90);
	assert.equal(unproject(0, 0, "north"), undefined);
	assert.ok(project(60, 90, "north").x > mapCenter);
	assert.ok(project(-60, 90, "south").x < mapCenter);
	assert.ok(project(60, 0, "north").y > mapCenter);
	assert.ok(project(-60, 180, "south").y < mapCenter);
	assert.equal(summarizeHemisphere(values, "north").peak, 85);
	assert.equal(summarizeHemisphere(values, "north").lowestLatitude, 47);
	assert.equal(summarizeHemisphere(values, "south").peak, 46);
	assert.equal(summarizeHemisphere(values, "south").lowestLatitude, 49);
	assert.equal(summarizeHemisphere(new Uint8Array(65_160), "south").peak, 0);
});

test("splits local night coverage at gaps across a UTC date boundary", () => {
	withTimeZone("America/Chicago", () => {
		const { geomagnetic } = snapshot();
		const now = Date.parse("2026-12-25T05:10:00Z");
		const night = getLocalNight(now);
		const { windows, peak, coverage } = getNightOutlook(geomagnetic, night);
		assert.equal(new Date(night.start).toISOString(), "2026-12-25T00:00:00.000Z");
		assert.equal(new Date(night.end).toISOString(), "2026-12-25T12:00:00.000Z");
		assert.match(formatLocalTime(night.start), /Dec 24, 2026, 6:00 PM CST/);
		assert.equal(coverage, "partial");
		assert.equal(peak, geomagnetic.series[3]);
		assert.deepEqual(windows.map(({ period }) => period?.kind), [undefined, "estimated", "estimated", undefined]);
		assert.equal(windows[0].start, night.start);
		assert.equal(windows[3].end, night.end);
		assert.deepEqual(getLocalNight(Date.parse("2026-12-25T11:59:59Z")), night);
		assert.equal(getLocalNight(night.end).start, night.start + 24 * hour);
		assert.equal(getNightOutlook({ ...geomagnetic, series: [] }, night).coverage, "unavailable");
	});

	withTimeZone("Asia/Kathmandu", () => {
		const night = getLocalNight(Date.parse("2026-12-25T00:15:00Z"));
		assert.equal(new Date(night.start).toISOString(), "2026-12-25T12:15:00.000Z");
		assert.equal(new Date(night.end).toISOString(), "2026-12-26T00:15:00.000Z");
	});
});

test("clips coverage checks to local nights spanning daylight saving transitions", () => {
	withTimeZone("America/New_York", () => {
		const spring = getLocalNight(Date.parse("2026-03-08T06:00:00Z"));
		assert.equal(spring.end - spring.start, 11 * hour);
		assert.match(formatLocalTime(spring.start), /Mar 7, 2026, 6:00 PM EST/);
		assert.match(formatLocalTime(spring.end), /Mar 8, 2026, 6:00 AM EDT/);

		const fall = getLocalNight(Date.parse("2026-11-01T06:00:00Z"));
		assert.equal(fall.end - fall.start, 13 * hour);
		assert.match(formatLocalTime(fall.start), /Oct 31, 2026, 6:00 PM EDT/);
		assert.match(formatLocalTime(fall.end), /Nov 1, 2026, 6:00 AM EST/);

		const starts = Array.from({ length: 5 }, (_, index) => fall.start + (index * 3 - 1) * hour);
		const { windows, peak, coverage } = getNightOutlook({
			...snapshot().geomagnetic,
			series: starts.map((start, index) => period(new Date(start).toISOString(), index, index < 2 ? "estimated" : "predicted")),
		}, fall);
		assert.equal(coverage, "full");
		assert.equal(windows.length, 5);
		assert.equal(windows[0].start, fall.start - hour);
		assert.equal(windows.at(-1).end, fall.end + hour);
		assert.equal(peak.kind, "predicted");
	});
});
