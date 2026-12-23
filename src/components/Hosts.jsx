import { photoUrl } from "../lib/photos";

const SHOWN = 3;

const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();

export function Avatar({ host, className = "size-11 text-sm" })
{
	return (
		<span className={`grid shrink-0 place-items-center overflow-hidden rounded-xl font-semibold border-2 border-(--ink) bg-(--card) text-(--ink) ${className}`} aria-hidden="true">
			{host.photo ? <img src={photoUrl(host.photo)} alt="" draggable="false" className="size-full object-cover" /> : initials(host.name)}
		</span>
	);
}

function hostedBy(hosts)
{
	if (hosts.length === 0) return "";
	if (hosts.length === 1) return `Hosted by ${hosts[0].name}`;
	if (hosts.length === 2) return `Hosted by ${hosts[0].name} and ${hosts[1].name}`;
	return `Hosted by ${hosts[0].name} and ${hosts.length - 1} others`;
}

// The small "who is behind this" section on a poster. Opens the details, where everyone is listed.
export function HostStrip({ poster, onClick })
{
	const { club, hosts } = poster;
	return (
		<button type="button" onClick={onClick} className="flex size-full rounded-none min-w-0 items-center gap-3 py-2 text-left transition-colors hover:bg-(--card) wide:px-3">
			{hosts.length > 0 && (
				<span className="flex shrink-0 gap-0.5">
					{hosts.slice(0, SHOWN).map((host) => <Avatar key={host.id} host={host} className="size-10 text-xs" />)}
				</span>
			)}
			<span className="min-w-0 leading-snug font-normal">
				<span className="block truncate font-semibold">{club.name}</span>
				<span className="block truncate text-sm text-(--soft-ink)">{hostedBy(hosts)}</span>
			</span>
		</button>
	);
}

export function HostList({ hosts })
{
	return (
		<ul className="grid border-t-2 border-(--ink) sm:grid-cols-2 sm:gap-x-6">
			{hosts.map((host) => (
				<li key={host.id} className="flex items-center gap-3 border-b border-(--ink)/25 py-2">
					<Avatar host={host} />
					<span className="leading-tight">
						<span className="block font-semibold">{host.name}</span>
						{host.role && <span className="block text-sm text-(--soft-ink)">{host.role}</span>}
					</span>
				</li>
			))}
		</ul>
	);
}
