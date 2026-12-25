export const hourMs = 60 * 60 * 1000;
export const longitudeCount = 360;
export const latitudeCount = 181;

type Product = {
	sourceUrl: string;
	fetchedAtUtc: string;
	expiresAtUtc: string;
};

export type AuroraGrid = {
	longitudeStartDeg: 0;
	latitudeStartDeg: -90;
	longitudeCount: 360;
	latitudeCount: 181;
	stepDeg: 1;
	valueUnit: "NOAA SWPC OVATION percent";
	valuesBase64: string;
};

export type Aurora = Product & {
	observationTimeUtc: string;
	forecastTimeUtc: string;
	grid: AuroraGrid;
};

export type KpPeriod = {
	startsAtUtc: string;
	kp: number;
	kind: "observed" | "estimated" | "predicted";
	noaaScale: "G1" | "G2" | "G3" | "G4" | "G5" | null;
};

export type Geomagnetic = Product & {
	periodHours: 3;
	series: KpPeriod[];
};

export type WeatherFeed = {
	schemaVersion: 1;
	aurora: Aurora | null;
	geomagnetic: Geomagnetic | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function isTimestamp(value: unknown): value is string {
	return typeof value === "string" &&
		/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|\+00:00)$/.test(value) &&
		Number.isFinite(Date.parse(value)) &&
		new Date(value).toISOString().slice(0, 19) === value.slice(0, 19);
}

function isProduct(value: Record<string, unknown>): boolean {
	return typeof value.sourceUrl === "string" &&
		isTimestamp(value.fetchedAtUtc) && isTimestamp(value.expiresAtUtc);
}

function isGrid(value: unknown): value is AuroraGrid {
	if (!isRecord(value) || value.longitudeStartDeg !== 0 || value.latitudeStartDeg !== -90 ||
		value.longitudeCount !== longitudeCount || value.latitudeCount !== latitudeCount ||
		value.stepDeg !== 1 || value.valueUnit !== "NOAA SWPC OVATION percent" ||
		typeof value.valuesBase64 !== "string" ||
		value.valuesBase64.length !== longitudeCount * latitudeCount * 4 / 3) return false;

	try {
		const values = atob(value.valuesBase64);
		return values.length === longitudeCount * latitudeCount &&
			Array.prototype.every.call(values, (value: string) => value.charCodeAt(0) <= 100);
	} catch {
		return false;
	}
}

function isAurora(value: unknown): value is Aurora {
	return isRecord(value) && isProduct(value) && isTimestamp(value.observationTimeUtc) &&
		isTimestamp(value.forecastTimeUtc) && isGrid(value.grid);
}

function isKpPeriod(value: unknown): value is KpPeriod {
	return isRecord(value) && isTimestamp(value.startsAtUtc) &&
		typeof value.kp === "number" && value.kp >= 0 && value.kp <= 9 &&
		(value.kind === "observed" || value.kind === "estimated" || value.kind === "predicted") &&
		(value.noaaScale === null || (typeof value.noaaScale === "string" && /^G[1-5]$/.test(value.noaaScale)));
}

function isGeomagnetic(value: unknown): value is Geomagnetic {
	if (!isRecord(value) || !isProduct(value) || value.periodHours !== 3 ||
		!Array.isArray(value.series) || value.series.length === 0) return false;

	const series: unknown[] = value.series;
	let nextStart = -Infinity;
	for (const period of series) {
		if (!isKpPeriod(period)) return false;
		const start = Date.parse(period.startsAtUtc);
		if (start < nextStart) return false;
		nextStart = start + 3 * hourMs;
	}
	return true;
}

export function isWeatherFeed(data: unknown): data is WeatherFeed {
	return isRecord(data) && data.schemaVersion === 1 &&
		(data.aurora === null || isAurora(data.aurora)) &&
		(data.geomagnetic === null || isGeomagnetic(data.geomagnetic));
}

export function availableProduct<T extends Product>(product: T | null | undefined, now: number | undefined) {
	return product && now !== undefined && now < Date.parse(product.expiresAtUtc) ? product : undefined;
}

export function isEarlierForecast(aurora: Aurora, now: number) {
	return now > Date.parse(aurora.forecastTimeUtc);
}
