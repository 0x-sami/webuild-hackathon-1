import { loadAccount, useAccount } from "../lib/account";
import { materialTheme } from "../lib/theme";

const PROBLEMS = {
	denied: "You cancelled the login. Nothing was shared.",
	expired: "That login took too long or was opened twice. Try again.",
	failed: "42 didn't confirm the login. Try again in a moment.",
};
const COLORS = materialTheme();
const BUTTON = "press mt-10 flex h-14 w-full max-w-xs items-center justify-center gap-3 rounded-full bg-(--primary) px-8 font-semibold text-(--on-primary) hover:bg-[color-mix(in_srgb,var(--primary),var(--on-primary)_8%)] active:bg-[color-mix(in_srgb,var(--primary),var(--on-primary)_12%)]";
const NOTICE = "mt-8 max-w-sm rounded-[16px] bg-(--error-container) px-5 py-3 text-(--on-error-container)";

// 42's logo, from Simple Icons.
const LOGO = (
	<svg viewBox="0 0 24 24" fill="currentColor" className="size-6 shrink-0" aria-hidden="true">
		<path d="M19.581 16.851H24v-4.439ZM24 3.574h-4.419v4.42l-4.419 4.418v4.44h4.419v-4.44L24 7.993Zm-4.419 0h-4.419v4.42zm-6.324 8.838H4.419l8.838-8.838H8.838L0 12.412v3.595h8.838v4.419h4.419z" />
	</svg>
);

// The first thing anyone sees. Nothing else is loaded until they are logged in.
function LoginScreen()
{
	const { status, configured } = useAccount();
	const offline = status === "offline";
	const problem = offline ? "ClubHub can't be reached right now."
		: configured ? PROBLEMS[new URLSearchParams(location.search).get("login")]
		: "Login isn't set up yet. Add FORTYTWO_UID and FORTYTWO_SECRET to .env on the server.";

	return (
		<main style={COLORS} className="h-dvh min-w-80 overflow-y-auto bg-linear-to-b/oklab from-(--primary-fixed-dim) to-(--surface) text-(--on-primary-fixed)">
			<div className="appear flex min-h-full flex-col items-center justify-center p-6 text-center">
				<h1 className="display text-6xl wide:text-7xl">ClubHub</h1>
				<p className="mt-4 text-lg text-(--on-primary-fixed-variant)">Every student club in one place.</p>
				{problem && <p role="alert" className={NOTICE}>{problem}</p>}
				{offline && <button type="button" onClick={loadAccount} className={BUTTON}>Try again</button>}
				{!offline && configured && <a href="/auth/login" className={BUTTON}>{LOGO}Log in with 42</a>}
			</div>
		</main>
	);
}

export default LoginScreen;
