export default function Footer() {
	return (
		<footer className="border-t border-white/10 text-sm text-slate-400">
			<div className="shell flex flex-wrap justify-between gap-2 py-6">
				<span>© {new Date().getFullYear()} SpaceBits</span>
				<span>Created by Slowik Cloud Solutions</span>
			</div>
		</footer>
	);
}
