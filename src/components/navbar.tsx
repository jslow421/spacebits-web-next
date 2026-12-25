"use client";

import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { Bars3Icon, ClockIcon, XMarkIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Features } from "~/features";
import { useClock } from "./useClock";

const navigation = [{ name: "Overview", path: "/" }];

if (Features.isEnabled(Features.available.peopleInSpace)) {
	navigation.push({ name: "People in Space", path: "/peopleinspace" });
}
if (Features.isEnabled(Features.available.upcomingLaunches)) {
	navigation.push({ name: "Launches", path: "/upcominglaunches" });
}
if (Features.isEnabled(Features.available.neo)) {
	navigation.push({ name: "Near-Earth Objects", path: "/neo" });
}
if (Features.isEnabled(Features.available.deepSpace)) {
	navigation.push({ name: "Deep Space", path: "/deep-space" });
}
if (Features.isEnabled(Features.available.iss)) {
	navigation.push({ name: "ISS Tracker", path: "/iss" });
}
if (Features.isEnabled(Features.available.spaceWeather)) {
	navigation.push({ name: "Space Weather", path: "/space-weather" });
}

function UtcClock() {
	const now = useClock();
	return (
		<div className="flex items-center gap-2 text-xs font-medium tabular-nums sm:text-sm">
			<ClockIcon className="hidden size-4 text-slate-400 min-[370px]:block sm:size-5" aria-hidden />
			<span>{now ? new Date(now).toISOString().slice(11, 19) : "--:--:--"}</span>
			<span className="text-slate-400">UTC</span>
		</div>
	);
}

export default function Navbar() {
	const path = usePathname().replace(/\/$/, "") || "/";
	const [open, setOpen] = useState(false);
	const links = navigation.map((item) => (
		<Link
			key={item.path}
			href={item.path}
			aria-current={path === item.path ? "page" : undefined}
			onClick={() => setOpen(false)}
			className="flex items-center py-4 text-sm font-medium text-slate-400 transition-colors hover:text-white
				aria-[current]:text-cyan-300 xl:border-b-2 xl:border-transparent xl:pt-[18px]
				xl:aria-[current]:border-cyan-300 xl:aria-[current]:text-white"
		>
			{item.name}
		</Link>
	));

	return (
		<header className="border-b border-white/10 bg-[#05080e]">
			<nav className="shell flex h-16 items-center justify-between gap-2 xl:grid xl:h-[76px] xl:grid-cols-[1fr_auto_1fr]" aria-label="Global">
				<Link href="/" className="flex w-fit items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
					<svg viewBox="0 0 44 40" className="w-8 text-cyan-300 sm:w-10" aria-hidden>
						<g transform="rotate(-34 22 20)">
							<circle cx="22" cy="20" r="14" fill="currentColor" />
							<ellipse cx="22" cy="20" rx="22" ry="6" fill="none" stroke="currentColor" strokeWidth="2.5" />
							<path d="M8 24 Q22 29 36 24" fill="none" stroke="#05080e" strokeWidth="2.6" />
						</g>
						<circle cx="35" cy="4" r="3" fill="white" />
					</svg>
					SpaceBits
				</Link>
				<div className="hidden h-full gap-6 xl:flex 2xl:gap-9">{links}</div>
				<div className="ml-auto flex items-center gap-3">
					<UtcClock />
					<button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="-mr-2 p-2 xl:hidden">
						<Bars3Icon className="size-6" aria-hidden />
					</button>
				</div>
			</nav>
			<Dialog className="relative z-10 xl:hidden" open={open} onClose={setOpen}>
				<div className="fixed inset-0 bg-black/70" aria-hidden />
				<DialogPanel className="fixed inset-x-0 top-0 max-h-dvh overflow-y-auto border-b border-white/10 bg-[#0f141e] pb-4">
					<div className="shell">
						<div className="flex h-16 items-center justify-between border-b border-white/10">
							<DialogTitle className="font-semibold">SpaceBits</DialogTitle>
							<button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="-mr-2 p-2">
								<XMarkIcon className="size-6" aria-hidden />
							</button>
						</div>
						<nav aria-label="Mobile">{links}</nav>
					</div>
				</DialogPanel>
			</Dialog>
		</header>
	);
}
