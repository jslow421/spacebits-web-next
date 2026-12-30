import { launchLibraryUrl } from "@/components/launchResults";

export default function LaunchCredit({ className }: { className: string }) {
	return (
		<p className={`text-xs text-slate-400 ${className}`}>
			Data from{" "}
			<a href={launchLibraryUrl} className="font-medium text-cyan-300 hover:underline">
				Launch Library 2 by The Space Devs
			</a>
		</p>
	);
}
