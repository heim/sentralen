-- Eieren, passkeys og økter. Tabellene følger formatet modulene i @kreativtorke/common forventer
-- (passkey og okter). Sentralen har én bruker: eieren.

create table users (
	id uuid primary key default gen_random_uuid(),
	email text not null unique,
	created_at timestamptz not null default now()
);

create table passkeys (
	id text primary key,
	user_id uuid not null references users (id),
	public_key bytea not null,
	counter bigint not null default 0,
	transports text[] not null default '{}',
	device_type text not null,
	backed_up boolean not null,
	name text not null,
	created_at timestamptz not null default now(),
	last_used_at timestamptz
);

create index passkeys_user_id_idx on passkeys (user_id);

create table passkey_challenges (
	id uuid primary key default gen_random_uuid(),
	challenge text not null,
	kind text not null check (kind in ('register', 'login', 'reauth')),
	user_id uuid references users (id),
	ref text,
	expires_at timestamptz not null,
	created_at timestamptz not null default now()
);

create table sessions (
	token_hash bytea primary key,
	user_id uuid not null references users (id),
	expires_at timestamptz not null,
	created_at timestamptz not null default now()
);

create index sessions_user_id_idx on sessions (user_id);
