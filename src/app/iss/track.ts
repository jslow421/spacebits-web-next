import { minute, type TimedSegment } from "./feed.ts";
import { earthFrame, groundPoint, interpolate, type GroundPoint } from "./orbit.ts";

export function positionAt(segment: TimedSegment, time: number) {
	const position = interpolate(segment, time);
	return position ? groundPoint(earthFrame(time)(position)) : undefined;
}

export function project(longitude: number, latitude: number) {
	return [(longitude + 180) * 2, (90 - latitude) * 2] as const;
}

function point(point: GroundPoint) {
	return project(point.longitude, point.latitude).map((value) => value.toFixed(2)).join(",");
}

export function mapPath(points: readonly GroundPoint[]) {
	let path = "";
	let previous: GroundPoint | undefined;
	for (const next of points) {
		if (!previous) {
			path += `M${point(next)}`;
		} else if (Math.abs(next.longitude - previous.longitude) > 180) {
			const edge = previous.longitude > 0 ? 180 : -180;
			const longitudeAcross = next.longitude + (edge > 0 ? 360 : -360);
			const ratio = (edge - previous.longitude) / (longitudeAcross - previous.longitude);
			const latitude = previous.latitude + ratio * (next.latitude - previous.latitude);
			path += `L${point({ ...next, longitude: edge, latitude })}M${point({ ...next, longitude: -edge, latitude })}`;
			path += `L${point(next)}`;
		} else {
			path += `L${point(next)}`;
		}
		previous = next;
	}
	return path;
}

export function groundTrack(segments: readonly TimedSegment[], now: number) {
	const past: string[] = [];
	const future: string[] = [];
	for (const [index, segment] of segments.entries()) {
		const sharedEnd = segment.until === segments[index + 1]?.from;
		const from = Math.max(segment.from, now - 45 * minute);
		const until = Math.min(segment.until - (sharedEnd ? 1 : 0), now + 45 * minute);
		const trackPath = (start: number, end: number) => {
			const points = [];
			for (let time = start; time < end; time += 30_000) {
				const position = positionAt(segment, time);
				if (position) points.push(position);
			}
			const endpoint = positionAt(segment, end);
			if (endpoint) points.push(endpoint);
			return mapPath(points);
		};
		if (from < Math.min(now, until)) past.push(trackPath(from, Math.min(now, until)));
		if (Math.max(now, from) < until) future.push(trackPath(Math.max(now, from), until));
	}
	return { past, future };
}
