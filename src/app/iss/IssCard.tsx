"use client";

import FeedRetry from "@/components/FeedRetry";
import { useIss } from "@/components/useSpaceFeed";
import { ArrowRightIcon, GlobeAltIcon, MapPinIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { Features } from "~/features";
import { compass, formatDuration, formatLocalTime, segmentAt, timeSegments, trajectoryStatus } from "./feed";
import { requestLocation, useObserver } from "./useObserver";
import { usePasses } from "./usePasses";

const enabled = Features.isEnabled(Features.available.iss);

export default function IssCard({ now, passNote }: {
	now: number | undefined;
	passNote?: (start: number) => ReactNode;
}) {
	const observer = useObserver();
	// The trajectory is a large download, and the card can't use it without a location.
	const { data, error, isLoading, retry, retryAt } = useIss(enabled && Boolean(observer.coordinates));
	const segments = useMemo(() => data ? timeSegments(data) : [], [data]);
	const segment = now === undefined ? undefined : segmentAt(segments, now);
	const { result, failed } = usePasses(segments, segment ? observer.coordinates : undefined, now, 4);
	const pass = result?.passes[0];
	const loading = !error && (isLoading || now === undefined);
	const older = data && now !== undefined && trajectoryStatus(data, segment, now) === "older";
	if (!enabled) return null;

	return (
		<section aria-labelledby="iss-card-heading" className="flex h-full flex-col gap-4 rounded-2xl border border-white/10
			bg-[#0f141e] p-5 transition-colors hover:border-cyan-300/40 sm:p-7"
		>
			<div className="flex items-center gap-4">
				<div className="grid size-12 shrink-0 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10
					text-cyan-300 sm:size-14"
				>
					<GlobeAltIcon aria-hidden className="size-6 sm:size-7" />
				</div>
				<div>
					<h2 id="iss-card-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">International Space Station</h2>
					<p className="mt-0.5 text-sm text-slate-400">Next likely sighting near you</p>
				</div>
			</div>
			{!observer.coordinates ? (
				<div className="space-y-2 text-sm text-slate-300">
					{observer.message && <p role="status">{observer.message}</p>}
					<button type="button" onClick={requestLocation} disabled={observer.locating}
						className="flex items-center gap-1.5 font-semibold text-cyan-300 hover:underline disabled:opacity-60"
					>
						<MapPinIcon aria-hidden className="size-4" /> {observer.locating ? "Finding location…" : "Use my location"}
					</button>
					<p className="text-slate-400">You can enter coordinates in the tracker.</p>
				</div>
			) : loading ? (
				<p role="status" className="text-sm text-slate-400">Loading the ISS trajectory…</p>
			) : !segment || error ? (
				<div className="space-y-2 text-sm text-slate-300">
					<p role="status">{data ? "No ISS trajectory covers this time." : "ISS trajectory unavailable."}</p>
					<FeedRetry retry={retry} retryAt={retryAt} now={now} />
				</div>
			) : pass ? (
				<div className="space-y-1">
					{passNote?.(pass.start.time)}
					<p className="font-semibold text-white">
						{now !== undefined && pass.start.time < now && "In progress · "}
						<time dateTime={new Date(pass.start.time).toISOString()}>{formatLocalTime(pass.start.time)}</time>
					</p>
					<p className="text-sm text-slate-300">
						{formatDuration(pass.end.time - pass.start.time)} · {compass(pass.start.azimuth)} to {compass(pass.end.azimuth)}
						{" · "}{Math.round(pass.peak.elevation)}° peak
					</p>
				</div>
			) : (
				<p role="status" className="text-sm text-slate-300">
					{result ? "No likely sightings in the available forecast." :
						failed ? "Sighting estimates unavailable." : "Calculating sighting estimates…"}
				</p>
			)}
			{older && <p className="text-xs font-medium text-amber-200">Older NASA trajectory</p>}
			<Link href="/iss" prefetch={false} className="mt-auto flex w-fit items-center gap-2 text-sm font-semibold text-cyan-300 hover:underline">
				Open ISS tracker <ArrowRightIcon aria-hidden className="size-4" />
			</Link>
		</section>
	);
}
