import { useState } from "react";
import { askToJoin } from "../lib/clubs";
import { LIMITS } from "../lib/limits";
import Field from "./Field";
import FormSheet from "./FormSheet";

export const BLANK_JOIN = { why: "", experience: "" };

// What someone fills in to join a club. Admins read it on their dashboard. The username is only shown: the
// server takes it from the login.
export function JoinFields({ user, form, onChange })
{
	const set = (key) => (value) => onChange((now) => ({ ...now, [key]: value }));
	return (
		<>
			<Field label="Your username" required readOnly value={user.login} />
			<Field label="Why do you want to join?" required area maxLength={LIMITS.why} value={form.why} onChange={set("why")} />
			<Field label="What have you done before?" area maxLength={LIMITS.experience} placeholder="Projects, skills, other clubs" value={form.experience} onChange={set("experience")} />
			<p className="text-sm text-(--soft-ink)">The club's admins will see this. Your username comes from your 42 login. If they accept, you're listed as a member on the club's page.</p>
		</>
	);
}

// The same form in a sheet, for a club that was already picked.
function JoinForm({ club, user, onClose })
{
	const [form, setForm] = useState(BLANK_JOIN);
	return (
		<FormSheet title={`Join ${club.club}`} seed={club.seed} submit="Send request" onSubmit={() => askToJoin({ ...form, club: club.club })} onClose={onClose}>
			<JoinFields user={user} form={form} onChange={setForm} />
		</FormSheet>
	);
}

export default JoinForm;
