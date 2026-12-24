import { useState } from "react";
import { changeSettings, deleteAccount, logOut } from "../lib/account";
import { LIMITS } from "../lib/limits";
import Field from "./Field";
import { DANGER, FILLED, TONAL } from "./Poster";

const HEADING = "display mt-10 mb-3 px-2 text-2xl";

function Switch({ label, hint, on, disabled, onChange })
{
	return (
		<button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-6 rounded-3xl bg-(--surface-high) px-5 py-4 text-left not-first-of-type:mt-1 focus-visible:-outline-offset-4">
			<span><span className="block font-semibold">{label}</span><span className="block text-sm text-(--soft-ink)">{hint}</span></span>
			<span aria-hidden="true" className={`flex h-8 w-14 shrink-0 items-center rounded-full border-2 px-1 transition-colors ${on ? "border-(--accent) bg-(--accent)" : "border-(--outline)"}`}>
				<span className={`size-6 rounded-full transition-[translate,scale,background-color] duration-200 ${on ? "translate-x-5 bg-(--on-accent)" : "-translate-x-0.5 scale-[0.67] bg-(--outline)"}`} />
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
	const saved = settings.role ?? "";
	const [role, setRole] = useState(saved);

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
			{error && <p role="alert" className="mt-4 font-semibold text-(--error)">{error}</p>}

			<h3 className={HEADING}>What others see</h3>
			<Switch label="Show my photo" hint="In Communities and Threads. When off, people see the start of your login." on={settings.showPhoto} disabled={busy} onChange={change("showPhoto")} />
			<Switch label="Show my full name" hint={`Adds "${user.name}" after your login.`} on={settings.showName} disabled={busy} onChange={change("showName")} />

			{user.admin && (
				<>
					<h3 className={HEADING}>Your role</h3>
					<form onSubmit={(e) => { e.preventDefault(); run(() => changeSettings({ role: role.trim() })); }} className="flex items-end gap-2 rounded-3xl bg-(--surface-high) p-5">
						<Field label="Personal role" maxLength={LIMITS.hostRole} placeholder="President" value={role} onChange={setRole} className="min-w-0 flex-1" />
						<button type="submit" disabled={busy || role.trim() === saved} className={`${FILLED} disabled:opacity-40`}>{role.trim() === saved && saved ? "Saved" : "Save"}</button>
					</form>
					<p className="mt-2 px-2 text-sm text-(--soft-ink)">With a role, you're added to "Who's behind it" on every new event you make.</p>
				</>
			)}

			<h3 className={HEADING}>Display</h3>
			<Switch label="Animations" hint="Moving posters and entrances. Always off if your device asks for less motion." on={settings.animations} disabled={busy} onChange={change("animations")} />

			<h3 className={HEADING}>Account</h3>
			<div className="mt-5 flex flex-wrap gap-2">
				<button type="button" disabled={busy} onClick={() => run(() => logOut())} className={FILLED}>Log out</button>
				<button type="button" disabled={busy} onClick={() => run(() => logOut(true))} className={TONAL}>Log out on every device</button>
			</div>
			{/* A club's admins share one account, so none of them can delete it. */}
			{user.admin ? null : deleting ? (
				<div ref={(el) => el?.scrollIntoView({ block: "center" })} role="alertdialog" aria-label="Delete your account" className="mt-6 rounded-3xl bg-(--surface-high) p-5">
					<p className="font-semibold">Delete your account and everything you've written here?</p>
					<p className="mt-1 text-sm text-(--soft-ink)">Replies to your comments go too. This can't be undone. Your 42 account isn't affected.</p>
					<div className="mt-4 flex flex-wrap gap-2">
						<button type="button" autoFocus onClick={() => setDeleting(false)} className={TONAL}>Keep it</button>
						<button type="button" disabled={busy} onClick={() => run(deleteAccount)} className={DANGER}>Delete everything</button>
					</div>
				</div>
			) : (
				<button type="button" onClick={() => setDeleting(true)} className="press mt-4 h-11 px-4 font-semibold text-(--error)">Delete my account</button>
			)}
		</div>
	);
}

export default SettingsView;
