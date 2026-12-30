import { formatLocalTime, getLocalNight } from "@/app/space-weather/outlook";
import LaunchCredit from "@/components/LaunchCredit";
import LaunchFeedStatus from "@/components/LaunchFeedStatus";
import LaunchRow from "@/components/LaunchRow";
import { isStale, scheduledLaunches } from "@/components/launches";
import { useLaunches } from "@/components/useSpaceFeed";
import { RocketLaunchIcon } from "@heroicons/react/24/outline";
import TonightSection from "./TonightSection";
import { pickLaunches } from "./when";

export default function LaunchSection({ now }: { now: number | undefined }) {
	const feed = useLaunches();
	const { data } = feed;
	const launches = data ? scheduledLaunches(data) : [];
	const night = now === undefined ? undefined : getLocalNight(now);
	const picked = data && night ? pickLaunches(launches, data.updated_at, now!, night) : undefined;

	return (
		<TonightSection title="Upcoming launches" subtitle="Launch times are in UTC" icon={RocketLaunchIcon}
			href="/upcominglaunches" linkLabel="All launches"
		>
			<LaunchFeedStatus feed={feed} launches={launches} empty={picked?.shown.length === 0} now={now} />
			{picked && picked.shown.length > 0 && (
				<div>
					{!picked.soon.length && (
						<p className="text-sm text-slate-300">
							{isStale(data!.updated_at, now!)
								? "Times for tonight can’t be confirmed from an old schedule."
								: `No launch has a confirmed time before ${formatLocalTime(night!.end)}.`}
							{" "}Next on the schedule:
						</p>
					)}
					<ul className="divide-y divide-white/10">
						{picked.shown.map((launch) => (
							<LaunchRow key={launch.id} launch={launch}
								badge={picked.soon.includes(launch) ? "Before tonight ends" : undefined} />
						))}
					</ul>
				</div>
			)}
			<LaunchCredit className="border-t border-white/10 pt-4" />
		</TonightSection>
	);
}
