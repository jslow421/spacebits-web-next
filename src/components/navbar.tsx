"use client";

import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { Bars3Icon, ChevronDownIcon, ClockIcon, XMarkIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Features } from "~/features";
import { useClock } from "./useClock";

function page(feature: string, name: string, path: string) {
	return Features.isEnabled(feature) ? [{ name, path }] : [];
}

const { available } = Features;

// A group with two or more enabled pages becomes a dropdown; with one, it is a plain link.
const navigation = [
	{ pages: [{ name: "Overview", path: "/" }] },
	{ pages: page(available.upcomingLaunches, "Launches", "/upcominglaunches") },
	{
		label: "In Orbit",
		pages: [
			...page(available.iss, "ISS Tracker", "/iss"),
			...page(available.peopleInSpace, "People in Space", "/peopleinspace"),
		],
	},
	{
		label: "Sky Watch",
		pages: [
			...page(available.tonight, "Tonight", "/tonight"),
			...page(available.spaceWeather, "Space Weather", "/space-weather"),
			...page(available.neo, "Near-Earth Objects", "/neo"),
		],
	},
	{ pages: page(available.deepSpace, "Deep Space", "/deep-space") },
].filter((group) => group.pages.length > 0);

const tabStyle = `flex items-center gap-1 border-b-2 border-transparent pt-[18px] pb-4 text-sm font-medium
	text-slate-400 transition-colors hover:text-white aria-[current]:border-cyan-300 aria-[current]:text-white
	data-current:border-cyan-300 data-current:text-white`;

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

// Open state for a menu. Any route change, including Back and Forward, closes it.
function useMenu(path: string) {
	const [open, setOpen] = useState(false);
	const [lastPath, setLastPath] = useState(path);
	if (path !== lastPath) {
		setLastPath(path);
		setOpen(false);
	}
	return [open, setOpen] as const;
}

const current = (path: string, href: string) => (path === href ? "page" : undefined);

type DropdownProps = { label?: string; pages: { name: string; path: string }[]; path: string };

function Dropdown({ label, pages, path }: DropdownProps) {
	const [open, setOpen] = useMenu(path);
	const root = useRef<HTMLDivElement>(null);
	const button = useRef<HTMLButtonElement>(null);
	const panelId = useId();

	// Listens on the document because Safari does not focus a clicked button or link, so blur events cannot be relied on.
	useEffect(() => {
		if (!open) return;
		const closeIfOutside = (event: Event) => {
			if (!root.current?.contains(event.target as Node)) setOpen(false);
		};
		const closeOnEscape = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return;
			setOpen(false);
			button.current?.focus({ preventScroll: true });
		};
		document.addEventListener("pointerdown", closeIfOutside);
		document.addEventListener("focusin", closeIfOutside);
		document.addEventListener("keydown", closeOnEscape);
		return () => {
			document.removeEventListener("pointerdown", closeIfOutside);
			document.removeEventListener("focusin", closeIfOutside);
			document.removeEventListener("keydown", closeOnEscape);
		};
	}, [open, setOpen]);

	const choose = (event: React.MouseEvent) => {
		// A modified click opens the page elsewhere, so the dropdown stays as it is.
		if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
		// The focused link is about to be hidden, so keep a keyboard user's place on the button.
		if (root.current?.contains(document.activeElement)) button.current?.focus({ preventScroll: true });
		setOpen(false);
	};

	return (
		<div ref={root} className="relative flex">
			<button
				ref={button}
				type="button"
				aria-expanded={open}
				aria-controls={panelId}
				data-current={pages.some((item) => item.path === path) || undefined}
				onClick={() => setOpen(!open)}
				className={`group ${tabStyle}`}
			>
				{label}
				<ChevronDownIcon className="size-4 group-aria-expanded:rotate-180" aria-hidden />
			</button>
			{/* Hidden rather than removed while closed, so that the static export contains these links. */}
			<div
				id={panelId}
				hidden={!open}
				className="absolute top-full left-1/2 z-20 mt-1 w-52 -translate-x-1/2 rounded-lg border border-white/10
					bg-[#0f141e] p-2 shadow-xl shadow-black/50"
			>
				{pages.map((item) => (
					<Link
						key={item.path}
						href={item.path}
						aria-current={current(path, item.path)}
						onClick={choose}
						className="block rounded-md px-3 py-2 text-sm font-medium text-slate-400 transition-colors
							hover:bg-white/5 hover:text-white aria-[current]:text-cyan-300"
					>
						{item.name}
					</Link>
				))}
			</div>
		</div>
	);
}

export default function Navbar() {
	const path = usePathname().replace(/\/$/, "") || "/";
	const [open, setOpen] = useMenu(path);

	return (
		<header className="border-b border-white/10 bg-[#05080e]">
			<nav className="shell flex h-16 items-center justify-between gap-2 lg:grid lg:h-[76px] lg:grid-cols-[1fr_auto_1fr]" aria-label="Global">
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
				<div className="hidden h-full gap-6 lg:flex 2xl:gap-9">
					{navigation.map(({ label, pages }) =>
						pages.length === 1 ? (
							<Link key={pages[0].path} href={pages[0].path} aria-current={current(path, pages[0].path)} className={tabStyle}>
								{pages[0].name}
							</Link>
						) : (
							<Dropdown key={label} label={label} pages={pages} path={path} />
						),
					)}
				</div>
				<div className="ml-auto flex items-center gap-3">
					<UtcClock />
					<button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="-mr-2 p-2 lg:hidden">
						<Bars3Icon className="size-6" aria-hidden />
					</button>
				</div>
			</nav>
			<Dialog className="relative z-10 lg:hidden" open={open} onClose={setOpen}>
				<div className="fixed inset-0 bg-black/70" aria-hidden />
				<DialogPanel className="fixed inset-x-0 top-0 max-h-dvh overflow-y-auto border-b border-white/10 bg-[#0f141e] pb-4">
					<div className="shell">
						<div className="flex h-16 items-center justify-between border-b border-white/10">
							<DialogTitle className="font-semibold">SpaceBits</DialogTitle>
							<button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="-mr-2 p-2">
								<XMarkIcon className="size-6" aria-hidden />
							</button>
						</div>
						<nav aria-label="Mobile">
							{navigation.map(({ label, pages }) => {
								const links = pages.map((item) => (
									<Link
										key={item.path}
										href={item.path}
										aria-current={current(path, item.path)}
										onClick={() => setOpen(false)}
										className="block py-4 text-sm font-medium text-slate-400 transition-colors hover:text-white
											aria-[current]:text-cyan-300"
									>
										{item.name}
									</Link>
								));
								return pages.length === 1 ? (
									links
								) : (
									<div key={label} role="group" aria-label={label}>
										<p className="pt-4 pb-1 text-xs font-semibold tracking-wider text-slate-400 uppercase" aria-hidden>
											{label}
										</p>
										<div className="border-l border-white/10 pl-4">{links}</div>
									</div>
								);
							})}
						</nav>
					</div>
				</DialogPanel>
			</Dialog>
		</header>
	);
}
