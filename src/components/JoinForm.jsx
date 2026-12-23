import { useState } from "react";
import { askToJoin } from "../lib/clubs";
import { LIMITS } from "../lib/limits";
import Field from "./Field";
import FormSheet from "./FormSheet";

// What someone fills in to join a club. Admins read it on their dashboard.
function JoinForm({ club, user, onClose })
{
	const [form, setForm] = useState({ name: user.name.slice(0, LIMITS.fullName), why: "", experience: "" });
	const set = (key) => (value) => setForm((now) => ({ ...now, [key]: value }));

	return (
		<FormSheet title={`Join ${club.club}`} seed={club.seed} submit="Send request" onSubmit={() => askToJoin({ ...form, club: club.club })} onClose={onClose}>
			<Field label="Your name" required maxLength={LIMITS.fullName} value={form.name} onChange={set("name")} />
			<Field label="Why do you want to join?" required area maxLength={LIMITS.why} value={form.why} onChange={set("why")} />
			<Field label="What have you done before?" area maxLength={LIMITS.experience} placeholder="Projects, skills, other clubs" value={form.experience} onChange={set("experience")} />
			<p className="text-sm text-(--soft-ink)">The club's admins will see this together with your 42 login.</p>
		</FormSheet>
	);
}

export default JoinForm;
