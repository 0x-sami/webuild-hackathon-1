import { useCallback, useEffect, useMemo, useState } from "react";
import gsap from "gsap";
import { CalendarDays, Layers, MessagesSquare, Users } from "lucide-react";
import { sendAssistantMessage } from "./assistantApi";
import ClubDetails from "./components/ClubDetails";
import ClubsView from "./components/ClubsView";
import CommunityView from "./components/CommunityView";
import DynamicIsland from "./components/DynamicIsland";
import EventsView from "./components/EventsView";
import FloatingNav from "./components/FloatingNav";
import LoginScreen from "./components/LoginScreen";
import PersonAvatar from "./components/PersonAvatar";
import PosterDeck from "./components/PosterDeck";
import PosterEditor from "./components/PosterEditor";
import SettingsView from "./components/SettingsView";
import ViewPanel from "./components/ViewPanel";
import { asPerson, loadAccount, useAccount } from "./lib/account";
import { reducedMotion } from "./lib/motion";
import { blankPoster, loadPosters, removePosters, restoreSamples, savePoster, usePosters } from "./lib/posters";
import { DEFAULT_SEED, theme } from "./lib/theme";

// Followed by the user's id, so people sharing a browser keep their own tickets.
const STORAGE_KEY = "clubhub.tickets";
const NOTICE_MS = 4500;

loadAccount();
loadPosters();

function savedTickets(userId)
{
	try
	{
		// Tickets from before there were logins go to the first person who logs in here.
		const old = localStorage.getItem(STORAGE_KEY);
		if (old) localStorage.setItem(`${STORAGE_KEY}.${userId}`, old);
		localStorage.removeItem(STORAGE_KEY);
		const ids = JSON.parse(localStorage.getItem(`${STORAGE_KEY}.${userId}`));
		return Array.isArray(ids) ? ids : [];
	}
	catch
	{
		return [];
	}
}

function ClubHub({ user })
{
	const { posters, ready } = usePosters();
	const [view, setView] = useState("posters");
	const [joined, setJoined] = useState(() => savedTickets(user.id));
	const [passed, setPassed] = useState([]);
	const [currentId, setCurrentId] = useState(null);
	const [detailsId, setDetailsId] = useState(null);
	const [editing, setEditing] = useState(null);
	// Either { posterId, saved } or { text }.
	const [notice, setNotice] = useState(null);

	const queue = useMemo(() => posters.filter(({ id }) => !joined.includes(id) && !passed.includes(id)), [posters, joined, passed]);
	const current = queue.find(({ id }) => id === currentId) ?? queue[0];
	const details = posters.find(({ id }) => id === detailsId) ?? null;
	const handled = posters.find(({ id }) => id === notice?.posterId);
	const tickets = posters.filter(({ id }) => joined.includes(id)).length;

	useEffect(() =>
	{
		try { localStorage.setItem(`${STORAGE_KEY}.${user.id}`, JSON.stringify(joined)); }
		catch { /* Storage can be blocked; tickets then last for this visit. */ }
	}, [joined, user.id]);

	useEffect(() =>
	{
		if (!notice) return;
		// The tab where the ticket now is hops, so people know where to look for it.
		const icon = document.querySelector("[data-section=clubs]").firstElementChild;
		if (notice.saved && !reducedMotion()) gsap.fromTo(icon, { y: 0 }, { keyframes: { y: [0, -12, 0, -5, 0] }, duration: 0.6, delay: 0.35, clearProps: "transform" });
		const timer = setTimeout(() => setNotice(null), NOTICE_MS);
		return () => clearTimeout(timer);
	}, [notice]);

	useEffect(() =>
	{
		const onKey = (e) => e.key === "Escape" && !e.target.closest?.("dialog, [data-chat]") && setView("posters");
		addEventListener("keydown", onKey);
		return () => removeEventListener("keydown", onKey);
	}, []);

	const join = ({ id }) =>
	{
		setJoined((ids) => [...ids.filter((other) => other !== id), id]);
		setNotice({ posterId: id, saved: true });
	};

	const leave = ({ id }) =>
	{
		setJoined((ids) => ids.filter((other) => other !== id));
		setPassed((ids) => ids.filter((other) => other !== id));
		setNotice(null);
	};

	const choose = (poster, interested, nextId) =>
	{
		setCurrentId(nextId);
		if (interested) return join(poster);
		setPassed((ids) => [...ids, poster.id]);
		setNotice({ posterId: poster.id, saved: false });
	};

	const undo = () =>
	{
		setCurrentId(handled.id);
		leave(handled);
	};

	const closeDetails = useCallback(() => setDetailsId(null), []);
	const openDetails = ({ id }) => setDetailsId(id);

	// A new poster starts with the club and people from the last one, since those rarely change.
	const create = () =>
	{
		const last = posters.find((poster) => poster.mine);
		const poster = blankPoster();
		setNotice(null);
		setEditing({ isNew: true, poster: last ? { ...poster, club: last.club, hosts: last.hosts } : poster });
	};

	const edit = (poster) =>
	{
		setDetailsId(null);
		setEditing({ isNew: false, poster });
	};

	const save = async (poster) =>
	{
		const { isNew } = editing;
		setEditing(null);
		if (isNew)
		{
			setView("posters");
			setCurrentId(poster.id);
		}
		const stored = await savePoster(poster);
		if (!stored) setNotice({ text: "This poster couldn't be stored, so it will be gone after you close the page." });
		else setNotice({ text: isNew ? "Your poster is up" : "Changes saved" });
	};

	const remove = ({ id }) =>
	{
		setEditing(null);
		setJoined((ids) => ids.filter((other) => other !== id));
		removePosters([id]);
		setNotice({ text: "Poster deleted" });
	};

	const removeSamples = () =>
	{
		const ids = posters.filter((poster) => !poster.mine).map(({ id }) => id);
		setJoined((now) => now.filter((id) => !ids.includes(id)));
		removePosters(ids);
	};

	const sections = [
		{ id: "posters", label: "Posters", icon: Layers },
		{ id: "events", label: "What's on", icon: CalendarDays },
		{ id: "clubs", label: "Clubs", icon: Users, count: tickets },
		{ id: "community", label: "Community", icon: MessagesSquare },
	];

	return (
		<main style={theme(current?.seed ?? DEFAULT_SEED)} className="relative h-dvh min-w-80 overflow-clip bg-(--surface) text-(--ink)">
			{ready && (
				<div inert={view !== "posters"} className="appear">
					<PosterDeck
						posters={queue}
						currentId={current?.id}
						empty={posters.length === 0}
						paused={view !== "posters" || details !== null || editing !== null}
						onBrowse={setCurrentId}
						onChoice={choose}
						onDetails={openDetails}
						onEdit={edit}
						onCreate={create}
						onRestart={() => { setPassed([]); if (passed.length === 0) setView("clubs"); }}
					/>
				</div>
			)}

			<ViewPanel open={view === "events"} label="What's on">
				<EventsView posters={posters} joined={joined} onDetails={openDetails} />
			</ViewPanel>
			<ViewPanel open={view === "clubs"} label="Clubs">
				<ClubsView
					posters={posters}
					joined={joined}
					onDetails={openDetails}
					onCreate={create}
					onRemoveSamples={removeSamples}
					onRestoreSamples={() => restoreSamples().catch(() => setNotice({ text: "The examples couldn't be loaded. Try again." }))}
				/>
			</ViewPanel>
			<ViewPanel open={view === "community"} label="Community">
				<CommunityView />
			</ViewPanel>
			<ViewPanel open={view === "settings"} label="Settings">
				<SettingsView user={user} />
			</ViewPanel>

			<button
				type="button"
				onClick={() => { setView(view === "settings" ? "posters" : "settings"); setNotice(null); }}
				aria-label={`Settings for ${user.login}`}
				aria-pressed={view === "settings"}
				className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-4 z-30 overflow-hidden aria-pressed:ring-4 aria-pressed:ring-(--card) wide:left-8"
			>
				<PersonAvatar person={asPerson(user)} className="size-11 rounded-lg text-sm" />
			</button>

			<div className="pointer-events-none absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 *:*:pointer-events-auto">
				<FloatingNav sections={sections} active={view} onSelect={(id) => { setView(id); setNotice(null); }} onCreate={create} />
			</div>

			<DynamicIsland onSend={sendAssistantMessage} notice={notice} poster={handled} onOpen={() => openDetails(handled)} onUndo={undo} />

			<ClubDetails
				poster={details}
				joined={details !== null && joined.includes(details.id)}
				onToggle={(poster) => { if (joined.includes(poster.id)) leave(poster); else { join(poster); closeDetails(); } }}
				onEdit={edit}
				onClose={closeDetails}
			/>
			{editing && (
				<PosterEditor
					key={editing.poster.id}
					poster={editing.poster}
					isNew={editing.isNew}
					onSave={save}
					onDelete={remove}
					onClose={() => setEditing(null)}
				/>
			)}
		</main>
	);
}

function App()
{
	const { status, user } = useAccount();
	if (status === "loading") return null;
	return user ? <ClubHub key={user.id} user={user} /> : <LoginScreen />;
}

export default App;
