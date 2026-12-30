import FeedRetry from "@/components/FeedRetry";
import { legacyLaunch, rocketLaunchLiveUrl } from "@/components/legacyLaunches";
import { useLegacyLaunches } from "@/components/useSpaceFeed";
import { useRef } from "react";

// Answers a link shared with a numeric ID, from the schedule that issued it.
export default function LegacyLaunchLink({ id, now }: { id: string; now: number | undefined }) {
	const { data, isLoading, error, retry } = useLegacyLaunches();
	const launch = data && now !== undefined ? legacyLaunch(data, id, now) : undefined;
	const expired = data && now !== undefined && !launch;
	const region = useRef<HTMLDivElement>(null);

	// The button goes away while the request runs, so keep keyboard focus beside it.
	function retryFromStatus() {
		region.current?.focus();
		retry();
	}

	return (
		<div className="mt-8 rounded-xl border border-cyan-300/30 bg-[#0f141e] p-4 text-sm text-slate-300 sm:p-5">
			<div ref={region} role="status" tabIndex={-1}>
				{isLoading && <p>Checking your older launch link…</p>}
				{error && <p>This is an older launch link, and it couldn’t be checked right now.</p>}
				{launch && <p className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">The launch in your link</p>}
				{expired && (
					<p>
						This launch link has expired.{" "}
						<a href="#launch-list" className="font-semibold text-cyan-300 hover:underline">See the current schedule</a>
					</p>
				)}
			</div>
			{error && <div className="mt-2"><FeedRetry retry={retryFromStatus} now={now} /></div>}
			{launch && (
				<div className="space-y-1 wrap-anywhere">
					<h2 className="mt-2 text-xl font-semibold text-white">{launch.title}</h2>
					<p>{launch.when}{launch.passed && " · Scheduled time passed"}</p>
					{launch.summary && <p className="text-slate-400">{launch.summary}</p>}
					{launch.site && <p className="text-slate-400">{launch.site}</p>}
					<p className="pt-2 text-xs text-slate-400">
						This older link isn’t matched to an entry in the schedule below. Data by{" "}
						<a href={rocketLaunchLiveUrl} className="font-medium text-cyan-300 hover:underline">RocketLaunch.Live</a>
						{launch.asOf && `, as of ${launch.asOf}`}.
					</p>
				</div>
			)}
		</div>
	);
}
