import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { CalendarDays, LayoutDashboard, Layers, MessagesSquare, Ticket, Users } from "lucide-react";
import { sendAssistantMessage } from "./assistantApi";
import ClubDetails from "./components/ClubDetails";
import ClubPage from "./components/ClubPage";
import ClubsView from "./components/ClubsView";
import CommunityView from "./components/CommunityView";
import DashboardView from "./components/DashboardView";
import DynamicIsland from "./components/DynamicIsland";
import EventsView from "./components/EventsView";
import FloatingNav from "./components/FloatingNav";
import LoginScreen from "./components/LoginScreen";
import MySpaceView from "./components/MySpaceView";
import PosterDeck from "./components/PosterDeck";
import PosterEditor from "./components/PosterEditor";
import ProfileMenu from "./components/ProfileMenu";
import ProfileView from "./components/ProfileView";
import PullToRefresh from "./components/PullToRefresh";
import SettingsView from "./components/SettingsView";
import TicketsView from "./components/TicketsView";
import SparklersView from "./components/SparklersView";
import ViewPanel from "./components/ViewPanel";
import { asHost, asPerson, loadAccount, logOut, useAccount } from "./lib/account";
import { clubsNow, GENERAL, markSeen, refreshClubs, removeEvent, saveEvent, useClubs } from "./lib/clubs";
import { leaContext } from "./lib/lea";
import { reducedMotion } from "./lib/motion";
import { savedPlace, savePlace } from "./lib/place";
import { blankPoster, loadPosters, ordered, removePosters, savePoster, usePosters } from "./lib/posters";
import { DEFAULT_SEED, theme } from "./lib/theme";

// Followed by the user's id, so people sharing a browser keep their own tickets.
const STORAGE_KEY = "clubhub.tickets";
const NOTICE_MS = 6500;
const ANSWER_CHECK_MS = 15_000;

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

function Spark({ user })
{
	const { posters: own, ready } = usePosters();
	const { clubs, posters: events, requests, ideas, members, achievements, status } = useClubs();
	const posters = useMemo(() => ordered([...events, ...own]), [events, own]);
	const [place] = useState(() => savedPlace(user.id));
	const [view, setView] = useState(place.view ?? (user.admin ? "dashboard" : "posters"));
	// The community being read, or null for the list of them.
	const [room, setRoom] = useState(place.room ?? null);
	// The club to scroll to, as { club }, when Lea leads to one.
	const [clubFocus, setClubFocus] = useState(null);
	// The name of the club whose page is open, or null for the list of them.
	const [clubName, setClubName] = useState(place.clubName ?? null);
	const [joined, setJoined] = useState(() => savedTickets(user.id));
	const [passed, setPassed] = useState([]);
	const [currentId, setCurrentId] = useState(null);
	const [detailsId, setDetailsId] = useState(null);
	const [editing, setEditing] = useState(null);
	// Either { posterId, saved } or { text, view }, where `view` is a screen to offer.
	const [notice, setNotice] = useState(null);

	const queue = useMemo(() => posters.filter(({ id }) => !joined.includes(id) && !passed.includes(id)), [posters, joined, passed]);
	const current = queue.find(({ id }) => id === currentId) ?? queue[0];
	// Material You: the whole app takes its colours from the poster on top.
	const colors = theme(current?.seed ?? DEFAULT_SEED);
	const clubOpen = clubs.find(({ club }) => club === clubName);
	const details = posters.find(({ id }) => id === detailsId) ?? null;
	const handled = posters.find(({ id }) => id === notice?.posterId);
	// Answers to this person's own requests that they have not seen yet. As text, so it only changes with them.
	const news = user.admin ? [] : requests.filter(({ seen }) => seen === false);
	const newsKey = news.map(({ id, status }) => `${id} ${status}`).join();
	const waiting = !user.admin && (requests.some(({ status }) => status === "pending") || ideas.some(({ mine, status }) => mine && status === "pending"));
	const announced = useRef("");

	useEffect(() =>
	{
		try { localStorage.setItem(`${STORAGE_KEY}.${user.id}`, JSON.stringify(joined)); }
		catch { /* Storage can be blocked; tickets then last for this visit. */ }
	}, [joined, user.id]);

	useEffect(() => savePlace(user.id, { view, room, clubName }), [user.id, view, room, clubName]);

	useEffect(() =>
	{
		if (!notice) return;
		// The tab that holds the ticket hops, so people know where to look for it.
		const icon = document.querySelector("[data-section=tickets]");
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

	// Picks up what admins changed whenever someone comes back to the app.
	useEffect(() =>
	{
		const refresh = () => { if (document.visibilityState === "visible") refreshClubs(); };
		refresh();
		document.addEventListener("visibilitychange", refresh);
		return () => document.removeEventListener("visibilitychange", refresh);
	}, []);

	useEffect(() =>
	{
		const meta = document.querySelector("meta[name=theme-color]");
		meta.content = colors["--bg"];
		return () => { meta.content = theme(DEFAULT_SEED)["--bg"]; };
	}, [colors]);

	// Someone waiting for a club, or for their idea to be approved, hears about it without reloading.
	useEffect(() =>
	{
		if (!waiting) return;
		const timer = setInterval(() => { if (document.visibilityState === "visible") refreshClubs(); }, ANSWER_CHECK_MS);
		return () => clearInterval(timer);
	}, [waiting]);

	useEffect(() =>
	{
		if (!newsKey || announced.current === newsKey) return;
		announced.current = newsKey;
		const [{ club, status }] = news;
		setNotice({
			view: "space",
			text: news.length > 1 ? `${news.length} clubs answered you` : status === "accepted" ? `${club} accepted you` : `${club} didn't accept you`,
		});
	}, [newsKey]);

	// My Space shows every answer, so opening it is having seen them. If this fails they stay news.
	useEffect(() =>
	{
		if (view === "space" && newsKey) markSeen(news.map(({ id }) => id)).catch(() => {});
	}, [view, newsKey]);

	const closeDetails = useCallback(() => setDetailsId(null), []);
	const openDetails = ({ id }) => setDetailsId(id);

	// Lea gets everything as it is now, including what admins changed since the last refresh.
	const askLea = (messages, { signal, onRetry }) =>
	{
		const getContext = async () =>
		{
			await refreshClubs();
			const now = clubsNow();
			return leaContext({ ...now, user, joined, general: GENERAL, loaded: now.status === "ready", posters: ordered([...now.posters, ...own]) });
		};
		return sendAssistantMessage(messages, { signal, onRetry, getContext });
	};

	const select = (id) =>
	{
		setView(id);
		setNotice(null);
		setClubFocus(null);
		setClubName(null);
		if (id === "community") setRoom(null);
	};

	// Opens what a card or button from Lea points at. Destinations are defined in assistant/response.js.
	const go = (destination, id) =>
	{
		if (destination === "event") return setDetailsId(id);
		select({ discover: "posters", club: "clubs", communities: "community" }[destination] ?? destination);
		if (destination === "club") setClubFocus({ club: id });
		if (destination === "community") setRoom(id);
	};

	const canEdit = (poster) => poster.mine || (user.admin === true && poster.club.name === user.club);

	const create = () =>
	{
		setNotice(null);
		// An admin with a role is behind their own events, until they take themselves off.
		const { role } = user.settings;
		const hosts = role ? [asHost({ ...asPerson(user), role })] : [];
		setEditing({ isNew: true, poster: { ...blankPoster(), club: { name: user.club, description: "", about: "" }, hosts } });
	};

	const edit = (poster) =>
	{
		setDetailsId(null);
		setEditing({ isNew: false, poster });
	};

	// Throws when an event could not be saved, so the editor can stay open.
	const save = async (poster) =>
	{
		const { isNew } = editing;
		const stored = poster.mine ? await savePoster(poster) : await saveEvent(poster).then(() => true);
		setEditing(null);
		if (!stored) setNotice({ text: "This poster couldn't be stored, so it will be gone after you close the page." });
		else setNotice({ text: isNew ? "Your event is up" : "Changes saved" });
	};

	const remove = async ({ id, mine }) =>
	{
		setEditing(null);
		try { await (mine ? removePosters([id]) : removeEvent(id)); }
		catch (problem) { return setNotice({ text: problem.message }); }
		setJoined((ids) => ids.filter((other) => other !== id));
		setNotice({ text: "Poster deleted" });
	};

	const sections = [
		...(user.admin ? [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }] : []),
		{ id: "clubs", label: "Clubs", icon: Users },
		{ id: "community", label: "Communities", icon: MessagesSquare },
		{ id: "posters", label: "Discover", icon: Layers },
		{ id: "tickets", label: "Tickets", icon: Ticket },
		{ id: "events", label: "What's on", icon: CalendarDays },
	];

	return (
		<main style={colors} className="dynamic relative h-dvh min-w-80 overflow-clip bg-(--bg) text-(--ink)">
			<PullToRefresh />
			{ready && status !== "loading" && (
				<div inert={view !== "posters"} className="appear">
					<PosterDeck
						posters={queue}
						currentId={current?.id}
						empty={posters.length === 0}
						paused={view !== "posters" || details !== null || editing !== null}
						onBrowse={setCurrentId}
						onChoice={choose}
						onDetails={openDetails}
						canEdit={canEdit}
						onEdit={edit}
						onCreate={user.admin ? create : undefined}
						onRestart={() => { setPassed([]); if (passed.length === 0) setView("tickets"); }}
					/>
				</div>
			)}

			{user.admin && (
				<ViewPanel open={view === "dashboard"} label="Dashboard">
					<DashboardView club={user.club} clubs={clubs.filter(({ club }) => club === user.club)} events={events.filter(({ club }) => club.name === user.club)} requests={requests} onCreate={create} onEdit={edit} />
				</ViewPanel>
			)}
			<ViewPanel open={view === "events"} label="What's on">
				<EventsView posters={posters} joined={joined} onDetails={openDetails} />
			</ViewPanel>
			<ViewPanel open={view === "clubs"} label="Clubs">
				{clubOpen ? (
					<ClubPage
						key={clubName}
						club={clubOpen}
						user={user}
						posters={posters}
						members={members}
						achievements={achievements}
						status={requests.find(({ club }) => club === clubName)?.status}
						onDetails={openDetails}
						onBack={() => { setClubName(null); setClubFocus({ club: clubName }); }}
					/>
				) : <ClubsView focus={clubFocus} user={user} ideas={ideas.filter(({ status: decision }) => decision === "approved")} clubs={clubs} posters={posters} requests={requests} onOpen={setClubName} onDetails={openDetails} onCommunity={(id) => { setRoom(id); setView("community"); }} />}
			</ViewPanel>
			<ViewPanel open={view === "community"} label="Communities">
				<CommunityView clubs={clubs} room={room} onOpen={setRoom} />
			</ViewPanel>
			<ViewPanel open={view === "tickets"} label="Tickets">
				<TicketsView posters={posters} joined={joined} onDetails={openDetails} />
			</ViewPanel>
			<ViewPanel open={!user.admin && view === "space"} label="My Space">
				<MySpaceView user={user} ideas={ideas.filter(({ mine }) => mine)} clubs={clubs} posters={posters} requests={requests} onDetails={openDetails} onCommunity={(id) => { setRoom(id); setView("community"); }} />
			</ViewPanel>
			<ViewPanel open={view === "profile"} label="Profile">
				<ProfileView user={user} posters={posters} onDetails={openDetails} />
			</ViewPanel>
			<ViewPanel open={view === "settings"} label="Settings">
				<SettingsView user={user} />
			</ViewPanel>

			<ProfileMenu
				user={user}
				active={view}
				news={news.length}
				onSelect={select}
				onLogOut={() => logOut().catch((problem) => setNotice({ text: problem.message }))}
			/>

			<div className="pointer-events-none absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 *:*:pointer-events-auto">
				<FloatingNav sections={sections} active={view} onSelect={select} />
			</div>

			<DynamicIsland onSend={askLea} app={{ clubs, posters, joined, onGo: go }} notice={notice} poster={handled} onOpen={() => openDetails(handled)} onUndo={undo} onView={select} />

			<ClubDetails
				poster={details}
				joined={details !== null && joined.includes(details.id)}
				onToggle={(poster) => { if (joined.includes(poster.id)) leave(poster); else { join(poster); closeDetails(); } }}
				canEdit={details !== null && canEdit(details)}
				onEdit={edit}
				onClose={closeDetails}
			/>
			{editing && (
				<PosterEditor
					key={editing.poster.id}
					poster={editing.poster}
					isNew={editing.isNew}
					club={editing.poster.mine ? undefined : user.club}
					members={members}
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
	if (!user) return <LoginScreen />;
	return user.sparkler ? <SparklersView /> : <Spark key={user.id} user={user} />;
}

export default App;
