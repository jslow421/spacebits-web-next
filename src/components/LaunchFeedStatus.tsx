import FeedRetry from "@/components/FeedRetry";
import LaunchDataAge from "@/components/LaunchDataAge";
import { formatUtc, isStale } from "@/components/launches";
import type { useLaunches } from "@/components/useSpaceFeed";
import type { UpcomingLaunch } from "@/models/upcomingLaunchModel";
import { useRef, useState } from "react";

// The time of the latest update that changed a launch, so that a refresh with news is announced and others aren't.
function useScheduleChange(updatedAt: string | undefined, launches: UpcomingLaunch[]) {
	const signature = launches
		.map(({ id, net, liftoff, status, precision }) => [id, net, liftoff, status, precision].join())
		.join(";");
	const [seen, setSeen] = useState<{ signature: string; changed?: string }>({ signature });
	if (signature !== seen.signature) setSeen({ signature, changed: seen.signature ? updatedAt : undefined });
	return seen.changed;
}

// Everything there is to say about the schedule besides the launches themselves.
export default function LaunchFeedStatus({ feed, launches, empty, now, className }: {
	feed: ReturnType<typeof useLaunches>;
	launches: UpcomingLaunch[];
	// Set when the view has a schedule with nothing to list.
	empty: boolean;
	now: number | undefined;
	className?: string;
}) {
	const { data, isLoading, failed, checking, offline, retry, retryAt } = feed;
	const region = useRef<HTMLDivElement>(null);
	const changed = useScheduleChange(data?.updated_at, launches);
	const stale = data !== undefined && now !== undefined && isStale(data.updated_at, now);
	const coolingDown = retryAt !== undefined && now !== undefined && retryAt > now;

	// The button goes away if the request works, so keep keyboard focus beside it.
	function retryFromStatus() {
		region.current?.focus();
		retry();
	}

	return (
		<div className={`space-y-2 text-sm ${className ?? ""}`}>
			<LaunchDataAge updatedAt={data?.updated_at} now={now} />
			{/* Stays mounted so that screen readers hear each change. */}
			<div ref={region} role="status" tabIndex={-1} className="space-y-2 text-slate-300">
				{offline ? (
					<p>{data ? "You’re offline. Showing the last schedule loaded." : "You’re offline, so the launch schedule can’t be loaded."}</p>
				) : failed ? (
					<p>
						{data ? "The schedule couldn’t be refreshed. Showing the last one loaded." : "The launch schedule is unavailable right now."}
						{coolingDown && <span className="sr-only"> You can try again shortly.</span>}
					</p>
				) : isLoading && <p className="text-slate-400">Loading launch schedule…</p>}
				{checking && !coolingDown && <p className="sr-only">Checking…</p>}
				{stale && (
					<p className="text-amber-200">
						This schedule is more than an hour old. Times may have changed, so countdowns and calendar links are hidden.
					</p>
				)}
				{empty && <p className="text-slate-400">No upcoming launches listed.</p>}
				{changed && <p className="sr-only">The launch schedule changed in the update of {formatUtc(Date.parse(changed))}.</p>}
			</div>
			{failed && <FeedRetry retry={retryFromStatus} retryAt={retryAt} now={now} checking={checking} />}
		</div>
	);
}
