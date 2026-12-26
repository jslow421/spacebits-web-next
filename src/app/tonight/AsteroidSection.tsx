import { formatLocalTime } from "@/app/space-weather/outlook";
import { closestApproach, diameterRange, updatedAt } from "@/components/approaches";
import FeedRetry from "@/components/FeedRetry";
import { useNeo } from "@/components/useSpaceFeed";
import { GlobeAltIcon } from "@heroicons/react/24/outline";
import TonightSection from "./TonightSection";
import { approachTiming } from "./when";

export default function AsteroidSection({ now }: { now: number | undefined }) {
	const { data, isLoading, error, retry } = useNeo();
	const objects = data?.data?.near_earth_objects ?? [];
	const closest = closestApproach(objects);
	const diameter = closest && diameterRange(closest.object);
	const timing = closest && now !== undefined ? approachTiming(closest.time, now) : undefined;
	const updated = updatedAt(data?.updated_date_time);

	return (
		<TonightSection title="Closest asteroid" subtitle="In the daily near-Earth feed" icon={GlobeAltIcon}
			href="/neo" linkLabel="All near-Earth objects"
		>
			{isLoading && <p role="status" className="text-sm text-slate-400">Loading near-Earth objects…</p>}
			{error && (
				<div className="space-y-2 text-sm text-slate-300">
					<p role="status">The near-Earth object feed is unavailable right now.</p>
					<FeedRetry retry={retry} now={now} />
				</div>
			)}
			{data && (closest ? (
				<div className="space-y-1">
					<p className="text-xl font-semibold wrap-anywhere">{closest.object.name || "Unnamed object"}</p>
					<p className="text-slate-200 tabular-nums">
						Misses Earth by {Math.round(closest.distance).toLocaleString("en-US")} mi
					</p>
					{timing && (
						<p className="text-sm text-slate-300">
							{timing.label} <time dateTime={new Date(timing.time).toISOString()}>{formatLocalTime(timing.time)}</time>
						</p>
					)}
					{diameter && <p className="text-sm text-slate-300">Estimated {diameter} across</p>}
					{closest.object.is_potentially_hazardous_asteroid && (
						<p className="text-sm font-semibold text-amber-200">Potentially hazardous</p>
					)}
				</div>
			) : (
				<p role="status" className="text-sm text-slate-300">
					{objects.length ? "The feed gives no miss distance for any object." : "No near-Earth objects are listed in the feed."}
				</p>
			))}
			{updated && (
				<p className="text-xs text-slate-400">
					Feed updated <time dateTime={updated.toISOString()}>{formatLocalTime(updated.getTime())}</time>
				</p>
			)}
		</TonightSection>
	);
}
