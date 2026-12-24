import type { NearEarthObject } from "@/models/neoModel";

export function missDistance(neo: NearEarthObject): number {
	let closest = Infinity;

	for (const approach of neo.close_approach_data ?? []) {
		if (approach.orbiting_body !== "Earth") continue;

		const miles = Number.parseFloat(approach.miss_distance?.miles ?? "");
		if (Number.isFinite(miles) && miles >= 0) closest = Math.min(closest, miles);
	}

	return closest;
}
