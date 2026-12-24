import { useEffect, useRef, useState } from "react";
import { LayoutGrid, LogOut, RefreshCw, Settings, UserRound } from "lucide-react";
import { asPerson } from "../lib/account";
import PersonAvatar from "./PersonAvatar";

const PAGES = [
	{ id: "space", label: "My Space", icon: LayoutGrid },
	{ id: "settings", label: "Settings", icon: Settings },
	{ id: "profile", label: "Profile", icon: UserRound },
];
const ROW = "press flex h-13 w-full items-center gap-4 rounded-2xl px-4 text-left text-lg font-semibold focus-visible:-outline-offset-4";

// Admins have no My Space: it is about joining clubs, and they run one.
const pagesFor = (user) => PAGES.filter(({ id }) => id !== "space" || !user.admin);

// The photo in the corner, and the menu that drops down from it. `news` is how many clubs answered a request
// since My Space was last opened.
function ProfileMenu({ user, active, news, onSelect, onLogOut })
{
	const [open, setOpen] = useState(false);
	const root = useRef(null);
	const trigger = useRef(null);
	const menu = useRef(null);

	useEffect(() =>
	{
		if (!open) return;
		menu.current.querySelector("button").focus();
		const onPress = (e) => !root.current.contains(e.target) && setOpen(false);
		addEventListener("pointerdown", onPress, true);
		return () => removeEventListener("pointerdown", onPress, true);
	}, [open]);

	const close = () =>
	{
		setOpen(false);
		trigger.current.focus();
	};

	const onKeyDown = (e) =>
	{
		if (!open) return;
		// Keeps the deck and the open page from answering the same key.
		e.stopPropagation();
		if (e.key === "Escape") return close();
		if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
		e.preventDefault();
		const rows = [...menu.current.querySelectorAll("button")];
		const at = rows.indexOf(document.activeElement);
		rows[e.key === "ArrowDown" ? (at + 1) % rows.length : (at <= 0 ? rows.length : at) - 1].focus();
	};

	const onBlur = (e) => e.relatedTarget && !root.current.contains(e.relatedTarget) && setOpen(false);

	return (
		<div ref={root} onKeyDown={onKeyDown} onBlur={onBlur} className={`absolute top-[max(0.75rem,env(safe-area-inset-top))] right-4 wide:right-8 ${open ? "z-50" : "z-30"}`}>
			<button
				ref={trigger}
				type="button"
				data-account
				onClick={() => setOpen(!open)}
				aria-label={`Account menu for ${user.login}${news > 0 ? `, ${news} new` : ""}`}
				aria-expanded={open}
				className={`relative block rounded-full ${open || PAGES.some(({ id }) => id === active) ? "ring-4 ring-(--accent)" : ""}`}
			>
				<PersonAvatar person={asPerson(user)} className="size-11 text-sm" />
				{news > 0 && <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full border-2 border-(--bg) bg-(--error)" aria-hidden="true" />}
			</button>
			{open && (
				<nav ref={menu} aria-label="Account" className="menu absolute top-full right-0 mt-2 w-60 rounded-3xl bg-(--surface-high) p-2 text-(--ink) shadow-lg shadow-black/15">
					<ul>
						{pagesFor(user).map(({ id, label, icon: Icon }) => (
							<li key={id}>
								<button type="button" onClick={() => { close(); onSelect(id); }} aria-current={active === id ? "page" : undefined} className={`${ROW} ${active === id ? "bg-(--tonal) text-(--on-tonal)" : ""}`}>
									<Icon size={22} strokeWidth={2} aria-hidden="true" />
									{label}
									{id === "space" && news > 0 && <span className="ml-auto grid h-6 min-w-6 place-items-center rounded-full bg-(--error) px-1.5 text-(--on-error) text-sm leading-none font-bold">{news}<span className="sr-only"> new</span></span>}
								</button>
							</li>
						))}
						<li className="mt-2 border-t border-(--line) pt-2">
							<button type="button" onClick={() => location.reload()} className={ROW}>
								<RefreshCw size={22} strokeWidth={2} aria-hidden="true" />
								Refresh
							</button>
						</li>
						<li>
							<button type="button" onClick={() => { close(); onLogOut(); }} className={ROW}>
								<LogOut size={22} strokeWidth={2} aria-hidden="true" />
								Log out
							</button>
						</li>
					</ul>
				</nav>
			)}
		</div>
	);
}

export default ProfileMenu;
