import LaunchStatus from "@/components/LaunchStatus";
import { launchHref, launchNames, launchWhen } from "@/components/launches";
import { getImageForType, getRocketType } from "@/models/rockets";
import type { UpcomingLaunch } from "@/models/upcomingLaunchModel";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import Link from "next/link";

export default function LaunchRow({ launch, badge }: { launch: UpcomingLaunch; badge?: string }) {
	const { title, vehicle } = launchNames(launch);
	const when = launchWhen(launch);
	return (
		<li>
			<Link href={launchHref(launch.id)} className="group flex items-center gap-3 py-4 sm:gap-4">
				<Image
					src={getImageForType(getRocketType(launch.vehicle))}
					alt=""
					width={56}
					height={56}
					className="size-11 shrink-0 rounded-lg object-cover sm:size-14"
				/>
				<div className="min-w-0 flex-1">
					<h3 className="line-clamp-2 text-sm font-semibold wrap-anywhere group-hover:text-cyan-300 sm:text-base">{title}</h3>
					<p className="mt-1 line-clamp-2 text-xs wrap-anywhere text-slate-400 sm:text-sm">
						{[launch.provider, vehicle].filter(Boolean).join(" · ")}
					</p>
					<LaunchStatus launch={launch} className="mt-1 text-xs" />
					{badge && <p className="mt-1 text-xs font-medium text-cyan-300">{badge}</p>}
				</div>
				<div className="max-w-28 shrink-0 text-right sm:max-w-44">
					{when.iso ? (
						<time dateTime={when.iso}>
							<span className="block text-sm font-medium">{when.date}</span>{" "}
							<span className="mt-1 block text-xs text-slate-400 sm:text-sm">{when.time}</span>
						</time>
					) : (
						<>
							<p className="text-sm font-medium">{when.date}</p>
							<p className="mt-1 text-xs text-slate-400 sm:text-sm">{when.time}</p>
						</>
					)}
				</div>
				<ChevronRightIcon className="hidden size-4 shrink-0 text-slate-500 group-hover:text-cyan-300 sm:block" aria-hidden />
			</Link>
		</li>
	);
}
