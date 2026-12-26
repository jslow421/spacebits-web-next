"use client";

import { craftName, formatUpdateTime, isStale, parseUpdateTime } from "@/app/peopleinspace/feed";
import FeedRetry from "@/components/FeedRetry";
import Loading from "@/components/loading";
import { useClock } from "@/components/useClock";
import { usePeople } from "@/components/useSpaceFeed";
import Image from "next/image";
import { useEffect } from "react";

export default function PeopleInSpace() {
	const now = useClock();
	const { data, isLoading, error, retry, retryAt } = usePeople();
	const updatedAt = parseUpdateTime(data?.update_time);

	useEffect(() => {
		document.title = "People In Space - SpaceBits";
	}, []);

	return (
		<section className="shell py-6 sm:py-9" aria-label="People in space">
			{isLoading && (
				<div role="status">
					<Loading isLoading={isLoading} />
					<span className="sr-only">Loading people in space…</span>
				</div>
			)}
			{error && (
				<div className="rounded-xl border border-white/10 bg-[#0f141e] p-5">
					<p role="status" className="text-slate-300">The list of people in space is unavailable right now.</p>
					<div className="mt-3">
						<FeedRetry retry={retry} retryAt={retryAt} now={now} />
					</div>
				</div>
			)}
			{data && (
				<>
					<div className="mb-4 flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm text-slate-400">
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
					<ul role="list" className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
						{data.people.map((person) => (
							<li key={person.name} className="divide-gray-200 col-span-1 divide-y rounded-lg bg-white shadow">
								<div className="flex w-full items-center justify-between space-x-6 p-6 text-black">
									<div className="flex-1 truncate">
										<div className="flex items-center space-x-3">
											<h3 className="text-gray-900 truncate text-sm font-medium">{person.name}</h3>
											<span
												className="bg-green-50 text-green-700 ring-green-600/20 inline-flex
													flex-shrink-0 items-center rounded-full px-1.5 py-0.5 text-xs font-medium
													ring-1 ring-inset"
											>
												{craftName(person)}
											</span>
										</div>
									</div>
									<Image
										className="bg-gray-300 h-10 w-10 flex-shrink-0 rounded-full"
										src={person.imgUrl ?? "/placeholder.jpg"}
										alt=""
										height={100}
										width={100}
									/>
								</div>
							</li>
						))}
					</ul>
				</>
			)}
		</section>
	);
}
