"use client";

import { formatUpdateTime, isStale, parseTime, personDetails, stationName } from "@/app/peopleinspace/feed";
import FeedRetry from "@/components/FeedRetry";
import Loading from "@/components/loading";
import { useClock } from "@/components/useClock";
import { usePeople } from "@/components/useSpaceFeed";
import { useEffect } from "react";

export default function PeopleInSpace() {
	const now = useClock();
	const { data, isLoading, error, retry, retryAt } = usePeople();
	const updatedAt = parseTime(data?.update_time);

	useEffect(() => {
		document.title = "People In Space - SpaceBits";
	}, []);

	return (
		<section className="shell py-12 sm:py-16" aria-labelledby="people-heading">
			<h1 id="people-heading" className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
				People in space
			</h1>
			{isLoading && (
				<div role="status" className="mt-8">
					<Loading isLoading={isLoading} />
					<span className="sr-only">Loading people in space…</span>
				</div>
			)}
			{error && (
				<div className="mt-8 rounded-xl border border-white/10 bg-[#0f141e] p-5">
					<p role="status" className="text-slate-300">The list of people in space is unavailable right now.</p>
					<div className="mt-3">
						<FeedRetry retry={retry} retryAt={retryAt} now={now} />
					</div>
				</div>
			)}
			{data && (
				<>
					<div className="mt-8 mb-4 flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm text-slate-400">
						{updatedAt === undefined ? (
							<p>Last update time unavailable</p>
						) : (
							<p>
								Last updated{" "}
								<time dateTime={new Date(updatedAt).toISOString()}>{formatUpdateTime(updatedAt)}</time>
							</p>
						)}
						{updatedAt !== undefined && now !== undefined && isStale(updatedAt, now) && (
							<p role="status" className="text-amber-200">This list may be out of date.</p>
						)}
					</div>
					<ul role="list" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{data.people.map((person) => {
							const details = personDetails(person, now);

							return (
								<li key={person.name} className="min-w-0 rounded-xl border border-white/10 bg-[#0f141e] p-5">
									<h2 className="text-xl font-semibold wrap-anywhere text-white">{person.name}</h2>
									<p className="mt-1 font-mono text-xs wrap-anywhere text-cyan-300">
										<span className="sr-only">Station: </span>
										{stationName(person)}
									</p>
									{details.length > 0 && (
										<div className="mt-4 grid gap-3 border-t border-white/10 pt-4">
											{details.map((group) => (
												<dl key={group[0].label} className="grid grid-cols-2 gap-x-4">
													{group.map(({ label, value }) => (
														<div key={label} className="min-w-0">
															<dt className="text-xs text-slate-400">{label}</dt>
															<dd className="mt-0.5 text-sm font-medium wrap-anywhere text-slate-200">{value}</dd>
														</div>
													))}
												</dl>
											))}
										</div>
									)}
								</li>
							);
						})}
					</ul>
				</>
			)}
		</section>
	);
}
