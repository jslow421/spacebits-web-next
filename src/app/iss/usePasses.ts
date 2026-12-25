"use client";

import { useEffect, useState } from "react";
import { minute, type TimedSegment } from "./feed";
import type { Coordinates } from "./location";
import type { VisiblePass } from "./passes";

type Search = {
	segments: TimedSegment[];
	coordinates: Coordinates;
	asOf: number;
	until: number;
	passes: VisiblePass[];
};

export function usePasses(
	segments: TimedSegment[],
	coordinates: Coordinates | undefined,
	now: number | undefined,
	limit: number,
) {
	const asOf = now === undefined ? undefined : Math.floor(now / (30 * minute)) * 30 * minute;
	const [result, setResult] = useState<Search>();
	const [failure, setFailure] = useState<Omit<Search, "until" | "passes">>();

	useEffect(() => {
		if (!coordinates || asOf === undefined || !segments.length) return;
		let cancelled = false;
		const until = segments[segments.length - 1].until;
		// Leave the homepage free to render, and download the solver only after a location is chosen.
		void import("./passes").then(({ passSearchStart, searchPasses }) => {
			if (cancelled) return;
			const passes = searchPasses(segments, coordinates, passSearchStart(asOf), { limit, limitAfter: asOf + 30 * minute });
			setResult({ segments, coordinates, asOf, until, passes });
		}).catch(() => {
			if (!cancelled) setFailure({ segments, coordinates, asOf });
		});
		return () => { cancelled = true; };
	}, [segments, coordinates, asOf, limit]);

	if (now === undefined || result?.segments !== segments || result.coordinates !== coordinates || result.asOf !== asOf) {
		return { result: undefined, failed: failure?.segments === segments && failure?.coordinates === coordinates && failure?.asOf === asOf };
	}
	return { result: { until: result.until, passes: result.passes.filter(({ end }) => end.time > now) }, failed: false };
}
