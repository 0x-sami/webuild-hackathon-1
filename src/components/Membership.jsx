import { useState } from "react";
import { Clock, UserCheck, UserPlus } from "lucide-react";
import JoinForm from "./JoinForm";
import { FILLED } from "./Poster";

const ROW = "flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left focus-visible:-outline-offset-4";

// Where someone stands with a club: a member, waiting for an answer, or free to ask.
function Membership({ club, user, status })
{
	const [joining, setJoining] = useState(false);
	if (status === "accepted") return <p className={ROW}><UserCheck size={20} className="shrink-0" aria-hidden="true" /><span className="font-semibold">You're a member</span></p>;
	if (status === "pending") return <p className={ROW}><Clock size={20} className="shrink-0" aria-hidden="true" /><span className="font-semibold">Request sent</span><span className="ml-auto text-sm text-(--soft-ink)">Waiting for an answer</span></p>;
	return (
		<>
			{status === "declined" && <p className="px-3 pb-2 text-sm text-(--soft-ink)">Your last request was not accepted.</p>}
			<button type="button" onClick={() => setJoining(true)} className={`${FILLED} w-full`}>
				<UserPlus size={20} className="shrink-0" aria-hidden="true" />
				{status === "declined" ? "Ask again" : "Join this club"}
			</button>
			{joining && <JoinForm club={club} user={user} onClose={() => setJoining(false)} />}
		</>
	);
}

export default Membership;
