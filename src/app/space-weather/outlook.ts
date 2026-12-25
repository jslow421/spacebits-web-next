import { hourMs, type Geomagnetic, type KpPeriod } from "./feed.ts";

type Window = { start: number; end: number };
type OutlookWindow = Window & { period?: KpPeriod };

const localDateTimeOptions = {
	month: "short",
	day: "numeric",
	year: "numeric",
	hour: "numeric",
	minute: "2-digit",
	timeZoneName: "short",
} satisfies Intl.DateTimeFormatOptions;

const kpFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const kpKindLabels = {
	observed: "Observed",
	estimated: "Estimated",
	predicted: "Predicted",
} as const;

export function formatLocalTime(timestamp: number) {
	return new Date(timestamp).toLocaleString("en-US", localDateTimeOptions);
}

export function formatKp(kp: number) {
	return kpFormat.format(kp);
}

export function describeKp({ kp, noaaScale }: KpPeriod) {
	if (noaaScale) {
		const severity = { G1: "Minor", G2: "Moderate", G3: "Strong", G4: "Severe", G5: "Extreme" };
		return `${severity[noaaScale]} geomagnetic storm`;
	}
	if (kp >= 5) return "Geomagnetic storm levels";
	if (kp >= 4) return "Elevated geomagnetic activity";
	return "Quiet geomagnetic conditions";
}

export function getCurrentConditions(geomagnetic: Geomagnetic, now: number) {
	const observed = geomagnetic.series.findLast(
		(period) => period.kind === "observed" && Date.parse(period.startsAtUtc) <= now,
	);
	const activeEstimate = geomagnetic.series.find((period) => {
		const start = Date.parse(period.startsAtUtc);
		return period.kind === "estimated" && start <= now && now < start + geomagnetic.periodHours * hourMs;
	});

	return {
		observed,
		activeEstimate,
		delayed: Boolean(observed && now >= Date.parse(observed.startsAtUtc) + 6 * hourMs),
	};
}

export function getLocalNight(now: number): Window {
	const local = new Date(now);
	const earlyMorning = local.getHours() < 6;
	const start = new Date(local);
	const end = new Date(local);
	// Change the local calendar boundaries so the UTC duration follows daylight saving changes.
	start.setDate(local.getDate() - Number(earlyMorning));
	start.setHours(18, 0, 0, 0);
	end.setDate(local.getDate() + Number(!earlyMorning));
	end.setHours(6, 0, 0, 0);
	return { start: start.getTime(), end: end.getTime() };
}

export function getNightOutlook(geomagnetic: Geomagnetic, night: Window) {
	const windows: OutlookWindow[] = [];
	let coveredUntil = night.start;
	let peak: KpPeriod | undefined;

	for (const period of geomagnetic.series) {
		if (period.kind === "observed") continue;
		const start = Date.parse(period.startsAtUtc);
		const end = start + geomagnetic.periodHours * hourMs;
		if (start >= night.end) break;
		if (end <= night.start) continue;

		if (start > coveredUntil) windows.push({ start: coveredUntil, end: start });
		windows.push({ start, end, period });
		coveredUntil = end;
		if (!peak || period.kp > peak.kp) peak = period;
	}

	if (coveredUntil < night.end) windows.push({ start: coveredUntil, end: night.end });
	const coverage = !peak ? "unavailable" : windows.some(({ period }) => !period) ? "partial" : "full";

	return { windows, peak, coverage } as const;
}
