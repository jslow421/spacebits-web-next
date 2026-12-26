import { ArrowRightIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useId, type ReactNode } from "react";

export default function TonightSection({ title, subtitle, icon: Icon, href, linkLabel, children }: {
	title: string;
	subtitle: string;
	icon: typeof ArrowRightIcon;
	href: string;
	linkLabel: string;
	children: ReactNode;
}) {
	const headingId = useId();
	return (
		<section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-white/10
			bg-[#0f141e] p-5 sm:p-7"
		>
			<div className="flex items-center gap-4">
				<div className="grid size-12 shrink-0 place-items-center rounded-xl border border-cyan-300/20 bg-cyan-300/10
					text-cyan-300 sm:size-14"
				>
					<Icon aria-hidden className="size-6 sm:size-7" />
				</div>
				<div className="min-w-0">
					<h2 id={headingId} className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
					<p className="mt-0.5 text-sm text-slate-400">{subtitle}</p>
				</div>
			</div>
			{children}
			<Link href={href} prefetch={false} className="mt-auto flex w-fit items-center gap-2 text-sm font-semibold text-cyan-300 hover:underline">
				{linkLabel} <ArrowRightIcon aria-hidden className="size-4 shrink-0" />
			</Link>
		</section>
	);
}
