const spacecraftIds = ["voyager-1", "voyager-2", "new-horizons"] as const;
const hourMs = 60 * 60 * 1000;
const staleAfterMs = 36 * hourMs;
const expireAfterMs = 7 * 24 * hourMs;
const kilometersPerAu = 149_597_870.7;

export type SpacecraftId = (typeof spacecraftIds)[number];

export type Estimate = {
	asOfUtc: string;
	distanceAu: number;
	oneWayLightTimeSeconds: number;
	sunRelativeSpeedKmS: number;
};

export type Reading = {
	id: SpacecraftId;
	status: "current" | "earlier" | "stale" | "expired" | "missing";
	estimate?: Estimate;
	asOfUtc?: string;
};

export type DeepSpaceFeed = {
	schemaVersion: 1;
	spacecraft: unknown[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

export function isDeepSpaceFeed(data: unknown): data is DeepSpaceFeed {
	return isRecord(data) && data.schemaVersion === 1 && Array.isArray(data.spacecraft);
}

function isPositiveNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isEstimate(value: unknown): value is Estimate {
	return (
		isRecord(value) &&
		typeof value.asOfUtc === "string" &&
		/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value.asOfUtc) &&
		Number.isFinite(Date.parse(value.asOfUtc)) &&
		isPositiveNumber(value.distanceAu) &&
		isPositiveNumber(value.oneWayLightTimeSeconds) &&
		isPositiveNumber(value.sunRelativeSpeedKmS)
	);
}

export function readings(data: unknown, now: number): Reading[] {
	const entries = isDeepSpaceFeed(data) ? data.spacecraft : [];
	const estimates = spacecraftIds.map((id) => {
		for (const entry of entries) {
			if (!isRecord(entry) || entry.id !== id || !isEstimate(entry.estimate)) continue;
			const epoch = Date.parse(entry.estimate.asOfUtc);
			if (epoch <= now) return { id, estimate: entry.estimate, epoch };
		}
		return { id };
	});
	const newestFreshEpoch = Math.max(
		...estimates.flatMap(({ epoch }) => (epoch !== undefined && now - epoch <= staleAfterMs ? [epoch] : [])),
	);

	return estimates.map(({ id, estimate, epoch }) => {
		if (!estimate || epoch === undefined) return { id, status: "missing" };
		const age = now - epoch;
		if (age > expireAfterMs) return { id, status: "expired", asOfUtc: estimate.asOfUtc };
		if (age > staleAfterMs) return { id, status: "stale", estimate };
		return { id, status: epoch === newestFreshEpoch ? "current" : "earlier", estimate };
	});
}

export function formatLightTime(seconds: number): string {
	const totalMinutes = Math.round(seconds / 60);
	const hours = Math.floor(totalMinutes / 60);
	const minutes = totalMinutes % 60;
	return `${hours} ${hours === 1 ? "hour" : "hours"} ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

const utcFormatter = new Intl.DateTimeFormat("en-US", {
	dateStyle: "long",
	timeStyle: "short",
	hourCycle: "h23",
	timeZone: "UTC",
});

const kilometerFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatUtc(asOfUtc: string): string {
	return `${utcFormatter.format(new Date(asOfUtc))} UTC`;
}

export function formatAu(distanceAu: number): string {
	return `${distanceAu.toFixed(2)} AU`;
}

export function formatKm(distanceAu: number): string {
	return `${kilometerFormatter.format(distanceAu * kilometersPerAu)} km`;
}
