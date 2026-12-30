import { formatLocalTime, getLocalNight } from "@/app/space-weather/outlook";
import FeedRetry from "@/components/FeedRetry";
import LaunchCredit from "@/components/LaunchCredit";
import LaunchDataAge from "@/components/LaunchDataAge";
import LaunchRow from "@/components/LaunchRow";
import { useLaunches } from "@/components/useSpaceFeed";
import { RocketLaunchIcon } from "@heroicons/react/24/outline";
import TonightSection from "./TonightSection";
import { pickLaunches } from "./when";

export default function LaunchSection({ now }: { now: number | undefined }) {
	const { data, isLoading, error, retry } = useLaunches();
	const night = now === undefined ? undefined : getLocalNight(now);
	const picked = data && night ? pickLaunches(data.launches.result, now!, night) : undefined;

	return (
		<TonightSection title="Upcoming launches" subtitle="Launch times are in UTC" icon={RocketLaunchIcon}
			href="/upcominglaunches" linkLabel="All launches"
		>
			{(isLoading || (!error && now === undefined)) && <p role="status" className="text-sm text-slate-400">Loading launches…</p>}
			{error && (
				<div className="space-y-2 text-sm text-slate-300">
					<p role="status">The launch schedule is unavailable right now.</p>
					<FeedRetry retry={retry} now={now} />
				</div>
			)}
			<LaunchDataAge collectedAt={data?.collected_at} now={now} />
			{picked && (
				<div>
					{!picked.shown.length ? (
						<p className="text-sm text-slate-400">No upcoming launches listed.</p>
					) : !picked.soon.length && (
						<p className="text-sm text-slate-300">
							No launch has a time set before {formatLocalTime(night!.end)}. Next on the schedule:
						</p>
					)}
					<ul className="divide-y divide-white/10">
						{picked.shown.map((launch) => (
							<LaunchRow key={launch.id} launch={launch} now={now!}
								badge={picked.soon.includes(launch) ? "Before tonight ends" : undefined} />
						))}
					</ul>
				</div>
			)}
			<LaunchCredit className="border-t border-white/10 pt-4" />
		</TonightSection>
	);
}
