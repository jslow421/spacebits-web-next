import type { NearEarthObject } from "@/models/neoModel";

// The closest reported pass by Earth, with its time in epoch milliseconds if the feed has one.
function nearestPass(neo: NearEarthObject) {
	let closest: { distance: number; time?: number } = { distance: Infinity };

	for (const approach of neo.close_approach_data ?? []) {
		if (approach.orbiting_body !== "Earth") continue;

		const miles = Number.parseFloat(approach.miss_distance?.miles ?? "");
		if (Number.isFinite(miles) && miles >= 0 && miles < closest.distance) {
			closest = { distance: miles, time: approach.epoch_date_close_approach };
		}
	}

	return closest;
}

export function missDistance(neo: NearEarthObject): number {
	return nearestPass(neo).distance;
}

/** The object with the nearest reported pass by Earth, if any has one. */
export function closestApproach(objects: NearEarthObject[]) {
	return objects
		.map((object) => ({ object, ...nearestPass(object) }))
		.filter(({ distance }) => Number.isFinite(distance))
		.sort((a, b) => a.distance - b.distance)[0];
}

function size(miles: number): string {
	return miles < 0.2 ? `${Math.round(miles * 5280).toLocaleString("en-US")} ft` : `${miles.toFixed(1)} mi`;
}

export function diameterRange(neo: NearEarthObject): string | undefined {
	const { estimated_diameter_min: min, estimated_diameter_max: max } = neo.estimated_diameter?.miles ?? {};
	if (typeof min !== "number" || typeof max !== "number") return undefined;
	return `${size(min)} to ${size(max)}`;
}

export function updatedAt(value: string | undefined) {
	if (!value) return;
	// The feed can use a space separator and nanoseconds followed by " UTC".
	const timestamp = Date.parse(value.replace(
		/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})(\.\d+)? UTC$/,
		"$1T$2$3Z",
	));
	if (Number.isFinite(timestamp)) return new Date(timestamp);
}
