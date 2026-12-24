import { useEffect, useRef, useState } from "react";
import { Ban, CalendarDays, Lightbulb, LogOut, UserRound, Users } from "lucide-react";
import { logOut } from "../lib/account";
import { savedPlace, savePlace } from "../lib/place";
import { theme } from "../lib/theme";
import BansView from "./BansView";
import EventsAdmin from "./EventsAdmin";
import FloatingNav from "./FloatingNav";
import IdeaReview from "./IdeaReview";
import MembersView from "./MembersView";
import PullToRefresh from "./PullToRefresh";
import UsersView from "./UsersView";

const COLORS = theme();
const SECTIONS = [
	{ id: "ideas", label: "Club ideas", icon: Lightbulb, page: IdeaReview },
	{ id: "events", label: "Events", icon: CalendarDays, page: EventsAdmin },
	{ id: "members", label: "Members", icon: Users, page: MembersView },
	{ id: "users", label: "Users", icon: UserRound, page: UsersView },
	{ id: "bans", label: "Bans", icon: Ban, page: BansView },
];

// All that Sparklers have: deciding which club ideas everyone gets to see, the clubs' events and
// members, and who is kept out.
function SparklersView()
{
	const [view, setView] = useState(() => savedPlace("sparklers").view ?? "ideas");
	const page = useRef(null);
	const [error, setError] = useState(null);
	const { page: Page } = SECTIONS.find(({ id }) => id === view);

	useEffect(() => savePlace("sparklers", { view }), [view]);

	return (
		<main style={COLORS} className="relative h-dvh min-w-80 overflow-clip bg-(--bg) text-(--ink)">
			<div ref={page} className="relative h-full overflow-y-auto overscroll-contain">
				<PullToRefresh scroller={page} />
				<div key={view} className="mx-auto max-w-4xl px-4 pt-5 pb-32">
					<header className="mb-8 flex items-center gap-2">
						<img src="/Logo.png" alt="" className="size-9 brightness-105 mix-blend-multiply" />
						<p className="app-name mr-auto text-3xl">Spark</p>
						<button type="button" onClick={() => logOut().catch((problem) => setError(problem.message))} className="press flex h-11 items-center gap-2 px-3 font-semibold"><LogOut size={18} aria-hidden="true" /> Log out</button>
					</header>
					{error && <p role="alert" className="mb-4 font-semibold text-(--error)">{error}</p>}
					<Page />
				</div>
			</div>
			<div className="pointer-events-none absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 *:*:pointer-events-auto">
				<FloatingNav sections={SECTIONS} active={view} onSelect={(id) => { setView(id); page.current.scrollTop = 0; }} />
			</div>
		</main>
	);
}

export default SparklersView;
