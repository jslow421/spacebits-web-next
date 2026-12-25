export const hour = 60 * 60 * 1000;

export const cells = [
	[-90, 0, 7],
	[-65, 90, 46],
	[-49, 359, 26],
	[0, 0, 91],
	[47, 180, 22],
	[61, 90, 85],
	[68, 0, 35],
	[70, 359, 6],
	[90, 0, 3],
];

export const period = (startsAtUtc, kp, kind, noaaScale = null) => ({ startsAtUtc, kp, kind, noaaScale });

export function snapshot() {
	const grid = Buffer.alloc(360 * 181);
	for (const [latitude, longitude, value] of cells) grid[(latitude + 90) * 360 + longitude] = value;

	return {
		schemaVersion: 1,
		aurora: {
			sourceUrl: "https://services.swpc.noaa.gov/json/ovation_aurora_latest.json",
			observationTimeUtc: "2026-12-25T04:57:00Z",
			forecastTimeUtc: "2026-12-25T05:40:00Z",
			fetchedAtUtc: "2026-12-25T05:05:00Z",
			expiresAtUtc: "2026-12-25T06:10:00Z",
			grid: {
				longitudeStartDeg: 0,
				latitudeStartDeg: -90,
				longitudeCount: 360,
				latitudeCount: 181,
				stepDeg: 1,
				valueUnit: "NOAA SWPC OVATION percent",
				valuesBase64: grid.toString("base64"),
			},
		},
		geomagnetic: {
			sourceUrl: "https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json",
			fetchedAtUtc: "2026-12-25T05:05:00Z",
			expiresAtUtc: "2026-12-25T07:00:00Z",
			periodHours: 3,
			series: [
				period("2026-12-24T18:00:00Z", 5.67, "observed", "G2"),
				period("2026-12-25T00:00:00Z", 2.33, "observed"),
				period("2026-12-25T03:00:00Z", 4.33, "estimated"),
				period("2026-12-25T06:00:00Z", 5, "estimated", "G1"),
				period("2026-12-25T12:00:00Z", 2.67, "predicted"),
			],
		},
	};
}
