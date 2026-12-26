import type { PeopleInSpaceModel, PersonInSpace } from "@/models/peopleModel";

// The collector runs every two hours and keeps its last good snapshot when the source fails.
export const staleAfterMs = 6 * 60 * 60 * 1000;

// Someone is always aboard a station, so an empty list means bad data.
export function isPeopleFeed(data: unknown): data is PeopleInSpaceModel {
	const people = (data as PeopleInSpaceModel | null | undefined)?.people;
	return Array.isArray(people) && people.length > 0
		&& people.every((person) => typeof person?.name === "string" && person.name.trim() !== "");
}

// The fields come from an external feed, so a wrong type or a blank counts as missing.
function text(value: unknown) {
	return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

// "Unknown" means in orbit, but not matched to a station.
export function stationName({ craft }: PersonInSpace) {
	const name = text(craft);
	return name === undefined || name === "Unknown" ? "Elsewhere in orbit" : name;
}

// The feed sends "2026-12-26 03:05:23 +0000" for its update time, which not every browser can parse as it
// stands, and RFC 3339 for launch times.
const timePattern = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.\d+)? ?(?:Z|UTC|([+-]\d{2}):?(\d{2}))$/;

export function parseTime(value: unknown) {
	if (typeof value !== "string") return;
	const match = value.trim().match(timePattern);
	if (!match) return;
	const [, date, time, offsetHours, offsetMinutes] = match;
	const offset = offsetHours ? `${offsetHours}:${offsetMinutes}` : "Z";
	const timestamp = Date.parse(`${date}T${time}${offset}`);
	return Number.isFinite(timestamp) ? timestamp : undefined;
}

export function isStale(updatedAt: number, now: number) {
	return now - updatedAt > staleAfterMs;
}

const updateTimeFormat = new Intl.DateTimeFormat("en-US", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "UTC",
});

export function formatUpdateTime(timestamp: number) {
	return `${updateTimeFormat.format(timestamp)} UTC`;
}

const dayMs = 24 * 60 * 60 * 1000;

// Whole days since the current flight launched, unless the launch is unknown or still ahead by this clock.
export function daysOnFlight({ launched_at }: PersonInSpace, now: number) {
	const launched = parseTime(launched_at);
	return launched !== undefined && launched <= now ? Math.floor((now - launched) / dayMs) : undefined;
}

const wholeNumber = new Intl.NumberFormat("en-US");

export function formatDays(days: number) {
	return `${wholeNumber.format(days)} ${days === 1 ? "day" : "days"}`;
}

export interface Detail {
	label: string;
	value: string;
}

// What is known about a person beyond their name and station: who they are, then their time in space.
export function personDetails(person: PersonInSpace, now: number | undefined): Detail[][] {
	const flight = now === undefined ? undefined : daysOnFlight(person, now);
	const total = person.days_in_space;
	// The total is as old as the snapshot, so a first flight could otherwise outrun it.
	const career = typeof total === "number" && Number.isInteger(total) && total >= 0
		? Math.max(total, flight ?? 0)
		: undefined;

	const groups = [
		[
			{ label: "Agency", value: text(person.agency) },
			{ label: "Nationality", value: text(person.nationality) },
		],
		[
			{ label: "This flight", value: flight === undefined ? undefined : formatDays(flight) },
			{ label: "Career", value: career === undefined ? undefined : formatDays(career) },
		],
	];

	return groups
		.map((group) => group.filter((detail): detail is Detail => detail.value !== undefined))
		.filter((group) => group.length > 0);
}
