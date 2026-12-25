"use client";

import FeedRetry from "@/components/FeedRetry";
import { useClock } from "@/components/useClock";
import { useIss } from "@/components/useSpaceFeed";
import { GlobeAltIcon } from "@heroicons/react/24/outline";
import { useMemo } from "react";
import { Features } from "~/features";
import { segmentAt, timeSegments, trajectoryStatus } from "./feed";
import LocationPanel from "./LocationPanel";
import PassList from "./PassList";
import StationMap from "./StationMap";
import styles from "./tracker.module.css";
import { useObserver } from "./useObserver";
import { usePasses } from "./usePasses";

const enabled = Features.isEnabled(Features.available.iss);

export default function Tracker() {
	const now = useClock();
	const { data, error, isLoading, retry, retryAt } = useIss(enabled);
	const { coordinates } = useObserver();
	const segments = useMemo(() => data ? timeSegments(data) : [], [data]);
	const segment = now === undefined ? undefined : segmentAt(segments, now);
	const ready = Boolean(data && segment && !error);
	const { result, failed } = usePasses(segments, ready ? coordinates : undefined, now, 6);
	const loading = !error && (isLoading || now === undefined);

	return (
		<div className={`shell py-10 sm:py-16 ${styles.tracker}`}>
			<header className="mb-8 max-w-3xl">
				<h1 className="flex items-center gap-3 text-[clamp(2.5rem,7vw,4.6rem)] leading-tight font-semibold tracking-[-0.05em]">
					<GlobeAltIcon aria-hidden className="size-9 shrink-0 text-cyan-300 sm:size-13" /> ISS Tracker
				</h1>
				{enabled && <p className="mt-3 text-base leading-relaxed text-slate-300 sm:text-lg">
					Follow the International Space Station’s estimated orbit and find the next chance to see it from Earth.
				</p>}
			</header>
			{!enabled ? (
				<p className="text-slate-300">The ISS tracker is currently unavailable.</p>
			) : (
				<>
					<div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(17rem,1fr)]">
						{ready && data && segment && now !== undefined ? (
							<StationMap data={data} now={now} segment={segment} segments={segments}
								older={trajectoryStatus(data, segment, now) === "older"} />
						) : (
							<section className={styles.panel} aria-labelledby="ground-track-heading">
								<h2 id="ground-track-heading" className="text-xl font-semibold tracking-tight">Station ground track</h2>
								<div className={`min-h-48 place-content-center gap-3 px-4 text-center text-sm text-slate-300 ${styles.world} ${styles.emptyWorld}`}>
									<p role="status">
										{loading ? "Loading the ISS trajectory…" : data
											? "No ISS trajectory covers the current time." : "ISS trajectory unavailable."}
									</p>
									{!loading && <FeedRetry retry={retry} retryAt={retryAt} now={now} />}
								</div>
							</section>
						)}
						<LocationPanel />
					</div>
					<PassList now={now} result={result} located={Boolean(coordinates)} unavailable={!ready && !loading} failed={failed} />
				</>
			)}
		</div>
	);
}
