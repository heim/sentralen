<script lang="ts">
	import { page } from '$app/state';

	/**
	 * Innstillingene som i Varebok og Postkassa: en meny til venstre i grupper, innholdet til høyre.
	 * Under 760 px blir menyen en rad med lenker over innholdet. Byggeklossene undersidene deler
	 * (`.kort`, `.rad`, `.knapp` …) står her under `.innhold`.
	 */
	let { children } = $props();

	const grupper = [
		{ tittel: 'Generelt', lenker: [{ href: '/innstillinger', label: 'Oversikt' }] },
		{
			tittel: 'Kilder',
			lenker: [
				{ href: '/innstillinger/varebok', label: 'Varebok' },
				{ href: '/innstillinger/postkassa', label: 'Postkassa' }
			]
		},
		{ tittel: 'Tilgang', lenker: [{ href: '/innstillinger/konto', label: 'Konto' }] }
	];

	const aktiv = (href: string) =>
		href === '/innstillinger'
			? page.url.pathname === href
			: page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
</script>

<header class="topp">
	<div class="merke">
		<a class="navn" href="/">Sentralen</a>
		<span class="under">Innstillinger</span>
	</div>
	<nav class="lenker" aria-label="Appen">
		<a href="/">Til tavla</a>
		<form method="POST" action="/logg-ut">
			<button type="submit" class="ut">Logg ut</button>
		</form>
	</nav>
</header>

<div class="rom">
	<nav class="meny" aria-label="Innstillinger">
		{#each grupper as g (g.tittel)}
			<section class="gruppe">
				<h2 class="lbl">{g.tittel}</h2>
				{#each g.lenker as l (l.href)}
					<a class="punkt" href={l.href} aria-current={aktiv(l.href) ? 'page' : undefined}>
						{l.label}
					</a>
				{/each}
			</section>
		{/each}
	</nav>
	<main class="innhold">
		{@render children()}
	</main>
</div>

<style>
	.topp {
		background: var(--ink);
		color: var(--ground);
		padding: 14px 32px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
	.merke {
		display: flex;
		align-items: baseline;
		gap: 12px;
	}
	.navn {
		font-size: 18px;
		font-weight: 700;
		letter-spacing: -0.01em;
		color: var(--ground);
	}
	.under {
		font-size: 13px;
		color: var(--faint);
	}
	.lenker {
		display: flex;
		gap: 8px;
		align-items: center;
	}
	.lenker form {
		margin: 0;
	}
	.lenker a,
	.ut {
		color: var(--ground);
		background: #262a38;
		padding: 8px 12px;
		border-radius: 6px;
		font-size: 13px;
		line-height: 20px;
	}
	.ut {
		border: 0;
		cursor: pointer;
		background: transparent;
		color: var(--faint);
	}
	.rom {
		max-width: 1000px;
		margin: 0 auto;
		padding: 24px 20px 48px;
		display: grid;
		grid-template-columns: 176px minmax(0, 1fr);
		gap: 28px;
		align-items: start;
	}
	.meny {
		display: flex;
		flex-direction: column;
		gap: 16px;
		position: sticky;
		top: 16px;
	}
	.gruppe {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.lbl {
		margin: 0 0 4px;
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.punkt {
		color: var(--ink);
		padding: 6px 10px;
		border-radius: 6px;
	}
	.punkt:hover {
		background: var(--well);
		text-decoration: none;
	}
	.punkt[aria-current='page'] {
		background: var(--card);
		border: 1px solid var(--line);
		padding: 5px 9px;
		font-weight: 600;
	}
	.innhold {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.innhold :global(h1) {
		margin: 0;
		font-size: 22px;
		letter-spacing: -0.01em;
	}
	.innhold :global(.les) {
		color: var(--muted);
	}
	.innhold :global(.s-head p) {
		margin: 6px 0 0;
		max-width: 60ch;
	}
	.innhold :global(.kort) {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 8px;
	}
	.innhold :global(.kort h2) {
		margin: 0;
		padding: 14px 18px;
		font-size: 14px;
		border-bottom: 1px solid var(--rule);
	}
	.innhold :global(.rad) {
		display: grid;
		grid-template-columns: 150px minmax(0, 1fr) auto;
		gap: 12px;
		align-items: center;
		padding: 12px 18px;
		border-bottom: 1px solid var(--rule);
	}
	.innhold :global(.rad:last-child) {
		border-bottom: 0;
	}
	.innhold :global(.knapp) {
		font-size: 13px;
		background: #fff;
		border: 1px solid #d4d7e2;
		border-radius: 6px;
		padding: 7px 12px;
		min-height: 34px;
		cursor: pointer;
		color: var(--ink);
	}
	.innhold :global(.knapp:disabled) {
		opacity: 0.5;
		cursor: default;
	}
	.innhold :global(.input) {
		font: inherit;
		border: 1px solid #d4d7e2;
		border-radius: 6px;
		padding: 7px 10px;
		min-width: 0;
		flex: 1;
	}
	.innhold :global(.chip) {
		display: inline-block;
		padding: 2px 10px;
		border-radius: 999px;
		font-size: 12px;
		font-weight: 600;
		white-space: nowrap;
	}
	.innhold :global(.chip-ok) {
		background: var(--good-bg);
		color: var(--good);
	}
	.innhold :global(.chip-varsel) {
		background: var(--warn-bg);
		color: var(--warn);
	}
	.innhold :global(.chip-av) {
		background: var(--well);
		color: var(--muted);
	}
	.innhold :global(.feil) {
		color: var(--bad);
		margin: 6px 0 0;
	}
	.innhold :global(.ok) {
		color: var(--good);
		margin: 6px 0 0;
	}
	@media (max-width: 760px) {
		.topp {
			padding: 12px 16px;
		}
		.rom {
			grid-template-columns: 1fr;
			gap: 16px;
			padding: 16px 12px 40px;
		}
		.meny {
			position: static;
			flex-direction: row;
			flex-wrap: wrap;
			gap: 4px;
		}
		.gruppe {
			flex-direction: row;
			gap: 4px;
		}
		.lbl {
			display: none;
		}
		.innhold :global(.rad) {
			grid-template-columns: 1fr;
			gap: 4px;
		}
	}
</style>
