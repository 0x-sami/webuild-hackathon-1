import { useState } from "react";
import { asPerson, changeSettings, deleteAccount, logOut } from "../lib/account";
import PersonAvatar from "./PersonAvatar";
import { FILLED, TONAL } from "./Poster";

const HEADING = "display mt-12 border-b border-(--line) pb-3 text-2xl";

function Switch({ label, hint, on, disabled, onChange })
{
	return (
		<button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-6 rounded-none border-b border-(--line) py-4 text-left focus-visible:-outline-offset-4">
			<span><span className="block font-semibold">{label}</span><span className="block text-sm text-(--soft-ink)">{hint}</span></span>
			<span aria-hidden="true" className={`flex h-8 w-14 shrink-0 rounded-full border border-(--line) p-0.5 transition-colors ${on ? "justify-end bg-(--ink)" : "bg-(--surface)"}`}>
				<span className={`w-6 rounded-full ${on ? "bg-(--surface)" : "bg-(--ink)"}`} />
			</span>
		</button>
	);
}

function SettingsView({ user })
{
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState(null);
	const [deleting, setDeleting] = useState(false);
	const { settings } = user;

	const run = async (task) =>
	{
		setBusy(true);
		setError(null);
		try { await task(); }
		catch (problem) { setError(problem.message); }
		setBusy(false);
	};
	const change = (key) => (value) => run(() => changeSettings({ [key]: value }));

	return (
		<div className="mx-auto max-w-2xl px-4 pt-20 pb-32">
			<h2 className="display text-4xl wide:text-6xl">Settings</h2>
			{error && <p role="alert" className="mt-4 font-semibold text-[#B3261E]">{error}</p>}

			<section aria-label="Your 42 profile" className="mt-6 flex overflow-hidden rounded-2xl border border-(--line) bg-(--surface)">
				<PersonAvatar person={asPerson(user)} className="min-h-32 w-28 rounded-none! border-0 border-r text-4xl wide:min-h-40 wide:w-40" />
				<div className="min-w-0 flex-1">
					<p className="border-b border-(--line) px-4 py-3 text-3xl font-semibold tracking-tight wrap-anywhere">{user.login}</p>
					<dl className="grid grid-cols-2 leading-snug font-semibold">
						<div className="min-w-0 px-4 py-3 wrap-anywhere"><dt className="text-sm font-normal text-(--soft-ink)">Name</dt><dd>{user.name}</dd></div>
						<div className="min-w-0 border-l border-(--line) px-4 py-3"><dt className="text-sm font-normal text-(--soft-ink)">Campus</dt><dd>{user.campus ?? "Not given"}</dd></div>
					</dl>
				</div>
			</section>

			<h3 className={HEADING}>What others see</h3>
			<Switch label="Show my photo" hint="In Community and Threads. When off, people see the start of your login." on={settings.showPhoto} disabled={busy} onChange={change("showPhoto")} />
			<Switch label="Show my full name" hint={`Adds "${user.name}" after your login.`} on={settings.showName} disabled={busy} onChange={change("showName")} />

			<h3 className={HEADING}>Display</h3>
			<Switch label="Animations" hint="Moving posters and entrances. Always off if your device asks for less motion." on={settings.animations} disabled={busy} onChange={change("animations")} />

			<h3 className={HEADING}>Account</h3>
			<div className="mt-5 flex flex-wrap gap-2">
				<button type="button" disabled={busy} onClick={() => run(() => logOut())} className={FILLED}>Log out</button>
				<button type="button" disabled={busy} onClick={() => run(() => logOut(true))} className={TONAL}>Log out on every device</button>
			</div>
			{deleting ? (
				<div ref={(el) => el?.scrollIntoView({ block: "center" })} role="alertdialog" aria-label="Delete your account" className="mt-6 rounded-2xl border border-(--line) bg-(--surface) p-4">
					<p className="font-semibold">Delete your account and everything you've written here?</p>
					<p className="mt-1 text-sm text-(--soft-ink)">Replies to your comments go too. This can't be undone. Your 42 account isn't affected.</p>
					<div className="mt-4 flex flex-wrap gap-2">
						<button type="button" autoFocus onClick={() => setDeleting(false)} className={TONAL}>Keep it</button>
						<button type="button" disabled={busy} onClick={() => run(deleteAccount)} className={FILLED}>Delete everything</button>
					</div>
				</div>
			) : (
				<button type="button" onClick={() => setDeleting(true)} className="mt-4 h-11 font-semibold text-[#B3261E] underline underline-offset-4">Delete my account</button>
			)}
		</div>
	);
}

export default SettingsView;
