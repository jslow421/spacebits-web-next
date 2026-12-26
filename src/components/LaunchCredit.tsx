import { rocketLaunchLiveUrl } from "@/components/launches";

export default function LaunchCredit({ className }: { className: string }) {
	return (
		<p className={`text-xs text-slate-400 ${className}`}>
			Data by{" "}
			<a href={rocketLaunchLiveUrl} className="font-medium text-cyan-300 hover:underline">
				RocketLaunch.Live
			</a>
		</p>
	);
}
