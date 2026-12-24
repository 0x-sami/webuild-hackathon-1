import { useState } from "react";
import { loadAccount, logInAsAdmin, useAccount } from "../lib/account";
import { theme } from "../lib/theme";

const PROBLEMS = {
	denied: "You cancelled the login. Nothing was shared.",
	expired: "That login took too long or was opened twice. Try again.",
	failed: "42 didn't confirm the login. Try again in a moment.",
};
// Placeholders. Set the name, and import a square image as the logo (`import logo from "../assets/logo.svg"`).
const APP_NAME = "App name";
const APP_LOGO = null;

const COLORS = theme();
// Widths of a bar, a gap, a bar and so on. Decoration only: it is not a code that scans.
const WIDTHS = [2, 1, 1, 2, 3, 2, 1, 1, 4, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 1, 2, 4, 2, 1, 1, 2, 3, 1, 1, 3, 1, 1, 2, 2, 1, 4, 1, 1, 2, 1, 1, 3, 2, 2, 1, 1, 3, 1, 2, 3, 1, 1, 1, 2, 2, 1, 1, 2];
// 42's logo, from Simple Icons.
const LOGO_42 = (
	<svg viewBox="0 0 24 24" fill="currentColor" className="size-5 shrink-0" aria-hidden="true">
		<path d="M19.581 16.851H24v-4.439ZM24 3.574h-4.419v4.42l-4.419 4.418v4.44h4.419v-4.44L24 7.993Zm-4.419 0h-4.419v4.42zm-6.324 8.838H4.419l8.838-8.838H8.838L0 12.412v3.595h8.838v4.419h4.419z" />
	</svg>
);

const total = WIDTHS.reduce((sum, width) => sum + width, 0);
const BARS = (
	<svg viewBox={`0 0 ${total} 1`} preserveAspectRatio="none" fill="currentColor" shapeRendering="crispEdges" className="absolute inset-x-3 inset-y-2.5 h-[calc(100%-1.25rem)] w-[calc(100%-1.5rem)]" aria-hidden="true">
		{WIDTHS.map((width, i) => i % 2 === 0 && <rect key={i} x={WIDTHS.slice(0, i).reduce((sum, before) => sum + before, 0)} width={width} height="1" />)}
	</svg>
);

// A button printed as a barcode, with its words where the digits would be.
function Barcode({ as: Tag = "button", children, ...props })
{
	return (
		<Tag {...props} className="press relative block size-full overflow-hidden rounded-2xl bg-(--card) text-(--on-card)">
			{BARS}
			<span className="absolute bottom-0 left-1/2 flex h-11 -translate-x-1/2 items-center gap-2 rounded-t-2xl bg-inherit px-4 text-lg font-semibold whitespace-nowrap">{children}</span>
		</Tag>
	);
}

// The first thing anyone sees: a ticket in, with the login on its stub. Nothing else is loaded until then.
function LoginScreen()
{
	const { status, configured, clubs } = useAccount();
	const [admin, setAdmin] = useState(false);
	const [club, setClub] = useState("");
	const [password, setPassword] = useState("");
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);
	const offline = status === "offline";
	const problem = error ? error : offline ? "The server can't be reached right now."
		: admin ? null
		: configured ? PROBLEMS[new URLSearchParams(location.search).get("login")]
		: "Login with 42 isn't set up yet. Add FORTYTWO_UID and FORTYTWO_SECRET to .env on the server.";

	const submit = async (e) =>
	{
		e.preventDefault();
		setBusy(true);
		setError(null);
		try { await logInAsAdmin(club, password); }
		catch (failure)
		{
			setError(failure.message);
			setBusy(false);
		}
	};

	return (
		<main style={COLORS} className="h-dvh min-w-80 overflow-y-auto bg-(--bg) text-(--ink)">
			<div className="flex min-h-full flex-col items-center justify-center gap-3 p-4">
				<div className="entry-ticket notice w-full max-w-sm short:max-w-2xl">
					<div className="flex min-w-0 flex-col">
						<div className="flex flex-1 items-center gap-4 px-6 py-10">
							{APP_LOGO
								? <img src={APP_LOGO} alt="" className="size-16 shrink-0 rounded-2xl object-cover" />
								: <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-(--card) text-sm font-medium text-(--on-card)" aria-hidden="true">Logo</div>}
							<h1 className="display min-w-0 text-4xl wrap-anywhere">{APP_NAME}</h1>
						</div>
						{problem && <p role="alert" className="mx-6 mb-6 rounded-2xl bg-(--error-container) px-4 py-3 text-(--on-error-container)">{problem}</p>}
					</div>
					<div className="entry-stub p-6">
						{admin && !offline ? (
							<form onSubmit={submit} className="flex h-full flex-col gap-2">
								<div className="flex min-h-0 flex-1 gap-2">
									<select required autoFocus aria-label="Your club" value={club} onChange={(e) => setClub(e.target.value)} className="w-2/5 min-w-0 rounded-xl border border-(--outline) bg-(--surface) px-2 text-base outline-none focus:ring-2 focus:ring-(--accent)">
										<option value="" disabled>Your club</option>
										{clubs.map((name) => <option key={name}>{name}</option>)}
									</select>
									<input type="password" required autoComplete="current-password" aria-label="Admin password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="min-w-0 flex-1 border border-(--outline) bg-(--surface) px-3 text-base outline-none focus:ring-2 focus:ring-(--accent)" />
								</div>
								<button type="submit" disabled={busy} className="press min-h-0 flex-1 bg-(--accent) font-semibold text-(--on-accent)">{busy ? "Logging in" : "Log in"}</button>
							</form>
						)
							: offline ? <Barcode type="button" onClick={loadAccount}>Try again</Barcode>
							: configured ? <Barcode as="a" href="/auth/login">{LOGO_42}Log in with 42</Barcode>
							: <Barcode type="button" disabled>Not ready yet</Barcode>}
					</div>
				</div>
				{!offline && (
					<button type="button" onClick={() => { setAdmin(!admin); setError(null); setPassword(""); }} className="press h-11 px-5 font-semibold text-(--accent)">
						{admin ? "Log in with 42 instead" : "Admin login"}
					</button>
				)}
			</div>
		</main>
	);
}

export default LoginScreen;
