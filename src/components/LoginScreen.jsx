import { loadAccount, useAccount } from "../lib/account";
import { DEFAULT_SEED } from "../lib/theme";
import { CARD, FILLED, PosterFrame } from "./Poster";
import PosterCard from "./PosterCard";

const PROBLEMS = {
	denied: "You cancelled the login. Nothing was shared.",
	expired: "That login took too long or was opened twice. Try again.",
	failed: "42 didn't confirm the login. Try again in a moment.",
};
const ART = { art: { kind: "drawing", drawing: "robot", shape: "full" } };

const Hero = (
	<p className="word-rise flex h-full items-center gap-[4cqw] [container-type:size]">
		<span className="text-[min(48cqw,92cqh)] leading-[0.8] font-semibold tracking-[-0.06em]">42</span>
		<span className="text-[clamp(1.25rem,4.6cqw,2.5rem)] leading-tight font-medium">Every club<span className="block text-(--soft-ink)">on one wall</span></span>
	</p>
);

// The first thing anyone sees. Nothing else is loaded until they are logged in.
function LoginScreen()
{
	const { status, configured } = useAccount();
	const problem = PROBLEMS[new URLSearchParams(location.search).get("login")];

	return (
		<main className="relative h-dvh min-w-80 overflow-hidden" data-stage="enter" data-words="enter">
			<PosterFrame seed={DEFAULT_SEED} title="Find your people" hero={Hero} card={<PosterCard poster={ART} className={CARD} />}>
				<p className="max-w-md py-4 text-lg leading-snug">See what student clubs are putting on, save a ticket, and talk to whoever else is going.</p>
				<div className="mt-auto">
					{problem && <p role="alert" className="mb-3 font-semibold text-[#B3261E]">{problem}</p>}
					{status === "offline" ? (
						<>
							<p role="alert" className="mb-3 font-semibold">ClubHub can't be reached right now.</p>
							<button type="button" onClick={loadAccount} className={FILLED}>Try again</button>
						</>
					) : configured ? (
						<>
							<a href="/auth/login" className={`${FILLED} w-full rounded-lg wide:w-fit wide:px-10`}>Log in with 42</a>
							<p className="mt-3 text-sm text-(--soft-ink)">ClubHub reads your login, name, photo and campus.</p>
						</>
					) : (
						<p role="alert" className="border-2 border-(--ink) bg-(--surface) p-4"><b className="block font-semibold">Login isn't set up yet</b>Add FORTYTWO_UID and FORTYTWO_SECRET to .env on the server.</p>
					)}
				</div>
			</PosterFrame>
		</main>
	);
}

export default LoginScreen;
