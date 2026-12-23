import { loadAccount, useAccount } from "../lib/account";
import { materialTheme } from "../lib/theme";

const PROBLEMS = {
	denied: "You cancelled the login. Nothing was shared.",
	expired: "That login took too long or was opened twice. Try again.",
	failed: "42 didn't confirm the login. Try again in a moment.",
};
// Placeholders. Set the name, and import a square image as the logo (`import logo from "../assets/logo.svg"`).
const APP_NAME = "App name";
const APP_LOGO = null;

const COLORS = materialTheme();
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
		<Tag {...props} className="press relative block size-full overflow-hidden rounded-lg border-2 border-(--ink) bg-white text-(--ink) enabled:hover:bg-(--ink) enabled:hover:text-white [a&]:hover:bg-(--ink) [a&]:hover:text-white">
			{BARS}
			<span className="absolute bottom-0 left-1/2 flex h-11 -translate-x-1/2 items-center gap-2 bg-inherit px-3 text-lg font-semibold whitespace-nowrap">{children}</span>
		</Tag>
	);
}

// The first thing anyone sees: a ticket in, with the login on its stub. Nothing else is loaded until then.
function LoginScreen()
{
	const { status, configured } = useAccount();
	const offline = status === "offline";
	const problem = offline ? "The server can't be reached right now."
		: configured ? PROBLEMS[new URLSearchParams(location.search).get("login")]
		: "Login isn't set up yet. Add FORTYTWO_UID and FORTYTWO_SECRET to .env on the server.";

	return (
		<main style={COLORS} className="h-dvh min-w-80 overflow-y-auto bg-linear-to-b/oklab from-(--primary-fixed-dim) to-(--surface) text-(--ink)">
			<div className="flex min-h-full items-center justify-center p-4">
				<div className="entry-ticket notice w-full max-w-sm short:max-w-2xl">
					<div className="flex min-w-0 flex-col">
						<div className="flex-1 p-6">
							{APP_LOGO
								? <img src={APP_LOGO} alt="" className="size-24 border-2 border-(--ink) object-cover" />
								: <div className="grid size-24 place-items-center border-2 border-dashed border-(--ink) bg-(--primary-fixed-dim) text-sm font-medium" aria-hidden="true">Logo</div>}
							<h1 className="display mt-6 text-5xl wrap-anywhere short:mt-4">{APP_NAME}</h1>
						</div>
						{problem && <p role="alert" className="border-t-2 border-(--ink) bg-(--error-container) px-6 py-3 font-medium text-(--on-error-container)">{problem}</p>}
						<dl className="grid grid-cols-2 border-t-2 border-(--ink) leading-snug font-semibold">
							<div className="px-6 py-3"><dt className="text-sm font-normal">Valid for</dt><dd>Every club</dd></div>
							<div className="border-l-2 border-(--ink) px-6 py-3"><dt className="text-sm font-normal">Admits</dt><dd>One student</dd></div>
						</dl>
					</div>
					<div className="entry-stub p-6">
						{offline ? <Barcode type="button" onClick={loadAccount}>Try again</Barcode>
							: configured ? <Barcode as="a" href="/auth/login">{LOGO_42}Log in with 42</Barcode>
							: <Barcode type="button" disabled>Not ready yet</Barcode>}
					</div>
				</div>
			</div>
		</main>
	);
}

export default LoginScreen;
