<script lang="ts">
	import Linje from '#lib/components/Linje.svelte';
	import Stolper from '#lib/components/Stolper.svelte';
	import {
		dato,
		endring,
		flytt,
		gyldigRekkefolge,
		kr,
		maanedsplasser,
		FLISER,
		type FlisId,
		type KildeNavn
	} from '#lib/tavle.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const tavle = $derived(data.tavle);
	const f = $derived(tavle.fliser);

	const LAGRING = 'sentralen-rekkefolge';

	const meta: Record<FlisId, { tittel: string; bred?: boolean }> = {
		utsolgt: { tittel: 'Selger, men utsolgt', bred: true },
		paavei: { tittel: 'På vei inn' },
		planlagt: { tittel: 'Planlagte innkjøp' },
		salg: { tittel: 'Salg', bred: true },
		kunder: { tittel: 'Kunder' },
		lager: { tittel: 'Lagerverdi' },
		angrerett: { tittel: 'Angrerettrisiko' }
	};

	let rekkefolge = $state<FlisId[]>([...FLISER]);
	let drar = $state<FlisId | null>(null);
	let over = $state<FlisId | null>(null);

	$effect(() => {
		try {
			rekkefolge = gyldigRekkefolge(JSON.parse(localStorage.getItem(LAGRING) ?? 'null'));
		} catch {
			rekkefolge = [...FLISER];
		}
	});

	function lagre(ny: FlisId[]) {
		rekkefolge = ny;
		try {
			localStorage.setItem(LAGRING, JSON.stringify(ny));
		} catch {
			// Privat modus o.l.: rekkefølgen gjelder bare til siden lastes på nytt.
		}
	}

	function flyttEtt(id: FlisId, retning: -1 | 1) {
		const i = rekkefolge.indexOf(id);
		const j = i + retning;
		if (j < 0 || j >= rekkefolge.length) return;
		const ny = [...rekkefolge];
		[ny[i], ny[j]] = [ny[j], ny[i]];
		lagre(ny);
	}

	function slipp(til: FlisId, e: DragEvent) {
		e.preventDefault();
		const fra = (e.dataTransfer?.getData('text/plain') as FlisId) || drar;
		if (fra) lagre(flytt(rekkefolge, fra, til));
		drar = null;
		over = null;
	}

	/** «Shopify, Postkassa og Broa». */
	function liste(navn: string[]) {
		return navn.length > 1 ? `${navn.slice(0, -1).join(', ')} og ${navn.at(-1)}` : navn.join('');
	}

	/** Koblet til, men svarte ikke: da sier brikken det i stedet for å forsvinne. */
	function svarerIkke(kilde: KildeNavn, tall: number | null | undefined) {
		return tall == null && !tavle.ikkeKoblet.includes(kilde);
	}

	/** Grepet drar hele flisen, så resten av flisen er fri til å merke tekst i. */
	function startDra(id: FlisId, e: DragEvent) {
		const flis = (e.currentTarget as HTMLElement).closest('section');
		if (e.dataTransfer) {
			e.dataTransfer.setData('text/plain', id);
			e.dataTransfer.effectAllowed = 'move';
			if (flis) {
				const r = flis.getBoundingClientRect();
				e.dataTransfer.setDragImage(flis, e.clientX - r.left, e.clientY - r.top);
			}
		}
		drar = id;
	}

	function dagerFarge(dager: number | null, paaVei: boolean) {
		if (paaVei) return 'var(--good)';
		if (dager === null) return 'var(--muted)';
		if (dager > 180) return 'var(--bad)';
		if (dager > 60) return 'var(--warn)';
		return 'var(--muted)';
	}

	function hentetKl(iso: string) {
		return new Date(iso).toLocaleTimeString('nb-NO', {
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'Europe/Oslo'
		});
	}

	const hilsen = $derived.by(() => {
		const time = Number(
			new Date(tavle.hentet).toLocaleString('nb-NO', { hour: 'numeric', timeZone: 'Europe/Oslo' })
		);
		if (time < 10) return 'God morgen';
		if (time < 17) return 'God dag';
		return 'God kveld';
	});
</script>

<svelte:head>
	<title>Sentralen</title>
</svelte:head>

<header class="topp">
	<div class="merke">
		<span class="navn">Sentralen</span>
		<span class="under">Synthshop · driftstavla</span>
	</div>
	<nav class="lenker" aria-label="Appene">
		{#if tavle.status?.postkassaUbesvart != null}
			<a href="https://postkassa.krto.no">
				Postkassa · <b>{tavle.status.postkassaUbesvart}</b> ubesvart
			</a>
		{:else if svarerIkke('Postkassa', tavle.status?.postkassaUbesvart)}
			<a href="https://postkassa.krto.no" class="nede">Postkassa · svarer ikke</a>
		{/if}
		{#if tavle.status?.varebokPaaVei != null}
			<a href="https://varebok.no">Varebok · <b>{tavle.status.varebokPaaVei}</b> på vei inn</a>
		{:else if svarerIkke('Varebok', tavle.status?.varebokPaaVei)}
			<a href="https://varebok.no" class="nede">Varebok · svarer ikke</a>
		{/if}
		{#if tavle.status?.broaIkkeBokfort != null}
			<span class="chip">Broa · <b>{tavle.status.broaIkkeBokfort}</b> ikke bokført</span>
		{/if}
		<a href="https://admin.shopify.com">Shopify</a>
		<a href="/innstillinger" class="tannhjul" aria-label="Innstillinger" title="Innstillinger">
			<svg
				width="16"
				height="16"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				aria-hidden="true"
			>
				<circle cx="12" cy="12" r="3" />
				<path
					d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
				/>
			</svg>
		</a>
		<form method="POST" action="/logg-ut">
			<button type="submit" class="ut">Logg ut</button>
		</form>
	</nav>
</header>

{#if tavle.dummy}
	<div class="dummy" role="note">
		<b>Dummy-data:</b>
		{liste(tavle.ikkeKoblet)}
		er ikke koblet til ennå. Flisene merket «dummy» viser ikke ekte tall. Nøklene legges inn under
		<a href="/innstillinger">Innstillinger</a>.
	</div>
{/if}

<main>
	<div class="tittelrad">
		<h1>{hilsen}</h1>
		<div class="hjelp">
			<span class="mus">Dra i ⋮⋮ for å flytte flisene</span>
			<span class="beroring">Flytt flisene med pilene</span>
			<button type="button" class="knapp" onclick={() => lagre([...FLISER])}>
				Tilbakestill rekkefølgen
			</button>
		</div>
	</div>

	<div class="rutenett">
		{#each rekkefolge as id, plass (id)}
			{@const flis = f[id]}
			<section
				class="flis"
				class:bred={meta[id].bred}
				class:drar={drar === id}
				class:over={over === id && drar !== null && drar !== id}
				aria-labelledby="t-{id}"
				role="group"
				ondragover={(e) => {
					e.preventDefault();
					over = id;
				}}
				ondrop={(e) => slipp(id, e)}
				ondragend={() => {
					drar = null;
					over = null;
				}}
			>
				<div class="flishode">
					<h2 id="t-{id}">{meta[id].tittel}</h2>
					<div class="flytt">
						<button
							type="button"
							aria-label="Flytt {meta[id].tittel} fram"
							disabled={plass === 0}
							onclick={() => flyttEtt(id, -1)}
						>
							‹
						</button>
						<button
							type="button"
							aria-label="Flytt {meta[id].tittel} bak"
							disabled={plass === rekkefolge.length - 1}
							onclick={() => flyttEtt(id, 1)}
						>
							›
						</button>
						<span
							class="grep"
							aria-hidden="true"
							draggable="true"
							title="Dra for å flytte"
							ondragstart={(e) => startDra(id, e)}
						>
							⋮⋮
						</span>
					</div>
				</div>

				{#if !flis.ok}
					<p class="feil">
						{flis.kilde} svarte ikke.
						<a href="/" data-sveltekit-reload>Prøv igjen</a>
					</p>
				{:else if flis.id === 'utsolgt'}
					{@const d = flis.data}
					{#if d.varer.length === 0}
						<p class="tom">Ingen utsolgte varer selger nå.</p>
					{:else}
						<div class="tabell">
							<table>
								<thead>
									<tr>
										<th>Vare</th><th class="h">Solgt 3 mnd</th><th class="h">Sist kjøpt inn</th>
									</tr>
								</thead>
								<tbody>
									{#each d.varer as v (v.sku)}
										<tr>
											<td>
												<div class="vnavn">{v.navn}</div>
												<div class="muted small">{v.merke}</div>
											</td>
											<td class="h sterk">{v.solgt3mnd}</td>
											<td class="h" style="color: {dagerFarge(v.dagerSidenInnkjop, v.paaVei)}">
												<span>
													{v.dagerSidenInnkjop === null ? '–' : `${v.dagerSidenInnkjop} d`}
												</span>
												{#if v.paaVei}<span class="paavei small">på vei</span>{/if}
											</td>
										</tr>
									{/each}
								</tbody>
							</table>
						</div>
					{/if}
					<p class="fot">
						{d.antall} varer er utsolgt og selger fortsatt · raskest først ·
						<a href="https://varebok.no">Se alle i Varebok</a>
					</p>
				{:else if flis.id === 'paavei'}
					{@const d = flis.data}
					{#if d.ordrer.length === 0}
						<p class="tom">Ingenting på vei inn.</p>
					{:else}
						<div class="tallrad">
							<span class="stort">{kr(d.sum)}</span>
							{#if d.iRute}<span class="merkelapp god">I rute</span>{:else}<span
									class="merkelapp varsel"
								>
									Forsinket
								</span>{/if}
						</div>
						<p class="muted">
							{d.ordrer.length}
							{d.ordrer.length === 1 ? 'ordre' : 'ordrer'} · {d.ordrer.reduce(
								(s, o) => s + o.linjer,
								0
							)} linjer
						</p>
						{#each d.ordrer as o (o.nummer)}
							<div class="linje">
								<div class="mellom">
									<span><span class="mono po">{o.nummer}</span> · {o.leverandor}</span><span>
										{o.ventet ? dato(o.ventet) : 'uten dato'}
									</span>
								</div>
								<div class="muted">{o.frakt}</div>
							</div>
						{/each}
					{/if}
				{:else if flis.id === 'planlagt'}
					{@const d = flis.data}
					{#if d.utkast.length === 0}
						<p class="tom">Ingen planlagte innkjøp.</p>
					{:else}
						<div class="stort">{kr(d.sum)}</div>
						<p class="muted">{d.utkast.length} utkast i betalingsplanen</p>
						{#each d.utkast as u (u.nummer)}
							<div class="linje mellom">
								<span>{u.leverandor} · <span class="muted">{u.maaned}</span></span><span
									class="sterk"
								>
									{kr(u.sum)}
								</span>
							</div>
						{/each}
						{#if !d.fraktAvklart}
							<p class="fot varseltekst">Frakt eller toll er ikke avklart på alle</p>
						{/if}
					{/if}
				{:else if flis.id === 'salg'}
					{@const d = flis.data}
					<div class="tre">
						<div>
							<div class="etikett">Bruttosalg eks. mva</div>
							<div class="mellomstort">{kr(d.brutto)}</div>
							<div class="etikett">{endring(d.brutto, d.bruttoForrige)} mot forrige 30 d</div>
						</div>
						<div>
							<div class="etikett">Ordrer</div>
							<div class="mellomstort">{d.ordrer}</div>
							<div class="etikett">{endring(d.ordrer, d.ordrerForrige)} mot forrige 30 d</div>
						</div>
						<div>
							<div class="etikett">Snitt per ordre</div>
							<div class="mellomstort">{kr(d.ordrer ? d.brutto / d.ordrer : 0)}</div>
							<div class="etikett">eks. mva</div>
						</div>
					</div>
					<div class="graf">
						<Stolper
							verdier={d.perUke.map((u) => u.ordrer)}
							etiketter={d.perUke.map((u) => `u${u.uke}`)}
							label="Ordrer per uke, siste 12 uker"
						/>
					</div>
					<p class="fot">Siste 30 dager · fra {flis.kilde}</p>
				{:else if flis.id === 'kunder'}
					{@const d = flis.data}
					{@const andelNye =
						d.nye + d.tilbake ? Math.round((d.nye / (d.nye + d.tilbake)) * 100) : 0}
					<div class="to">
						<div>
							<div class="etikett">Nye kunder</div>
							<div class="stort">{d.nye}</div>
						</div>
						<div>
							<div class="etikett">Kom tilbake</div>
							<div class="stort">{d.tilbake}</div>
						</div>
					</div>
					<div class="andel" role="img" aria-label="{andelNye} prosent nye kunder">
						<span style="width: {andelNye}%; background: var(--accent)"></span><span
							style="width: {100 - andelNye}%; background: var(--orange)"
						></span>
					</div>
					<p class="fot">Siste 2 måneder · blått nye, oransje tilbakevendende</p>
				{:else if flis.id === 'lager'}
					{@const d = flis.data}
					{@const p = maanedsplasser(d.perMaaned)}
					{@const tall = d.perMaaned.map((m) => m.verdi)}
					<div class="stort">{kr(d.verdi)}</div>
					<p class="muted">
						Lagerverdi til landed cost{d.verdiForrigeMaaned !== null
							? ` · ${endring(d.verdi, d.verdiForrigeMaaned)} siste måned`
							: ''}
					</p>
					<div class="graf">
						<Linje
							verdier={p.verdier}
							etiketter={p.etiketter}
							label="Lagerverdi, siste 12 måneder"
						/>
					</div>
					{#if tall.length > 1}
						<p class="fot spenn">
							lavest {kr(Math.min(...tall))} · høyest {kr(Math.max(...tall))}
						</p>
					{/if}
					<p class="fot">Bakover regnet fra innkjøp og salg, så nattlige bilder</p>
				{:else if flis.id === 'angrerett'}
					{@const d = flis.data}
					<div class="stort">{kr(d.sum)}</div>
					<p class="muted">{d.ordrer} ordrer de siste 21 dagene</p>
					<div class="linje mellom">
						<span class="muted">Reelt tap ved retur</span><span class="sterk">
							{kr(d.reeltTap)}
						</span>
					</div>
					<p class="fot">
						Grovt tall: pengene kan måtte betales tilbake. Tapet er utfrakt og gebyrer.
					</p>
				{/if}

				<p class="kilde">
					{flis.kilde}{flis.dummy ? ' · dummy' : ''} · {flis.ok ? 'hentet' : 'prøvd'}
					{hentetKl(flis.hentet)}
				</p>
			</section>
		{/each}
	</div>
</main>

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
	}
	.under {
		font-size: 13px;
		color: var(--faint);
	}
	.lenker {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}
	.lenker a,
	.chip,
	.ut {
		color: var(--ground);
		background: #262a38;
		padding: 8px 12px;
		border-radius: 6px;
		font-size: 13px;
		line-height: 20px;
	}
	.lenker form {
		margin: 0;
	}
	.lenker .tannhjul {
		display: inline-flex;
		align-items: center;
		padding: 10px;
	}
	.lenker .nede {
		color: #ffd79a;
	}
	.ut {
		border: 0;
		cursor: pointer;
		background: transparent;
		color: var(--faint);
	}
	.dummy {
		background: var(--warn-bg);
		color: #6b3f00;
		padding: 10px 32px;
		font-size: 13px;
	}
	main {
		max-width: 1240px;
		margin: 0 auto;
		padding: 24px 20px 48px;
	}
	.tittelrad {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 8px;
		margin-bottom: 16px;
	}
	h1 {
		margin: 0;
		font-size: 22px;
		letter-spacing: -0.01em;
	}
	.hjelp {
		display: flex;
		gap: 12px;
		align-items: center;
		font-size: 13px;
		color: var(--muted);
	}
	.knapp {
		font-size: 13px;
		background: #fff;
		border: 1px solid #d4d7e2;
		border-radius: 6px;
		padding: 8px 12px;
		min-height: 36px;
		cursor: pointer;
		color: var(--ink);
	}
	.rutenett {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
		gap: 16px;
	}
	.flis {
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 16px 18px;
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.flis.bred {
		grid-column: span 2;
	}
	.flis.drar {
		opacity: 0.4;
	}
	.flis.over {
		border: 2px dashed var(--accent);
		padding: 15px 17px;
	}
	@media (max-width: 760px) {
		.flis.bred {
			grid-column: auto;
		}
		.topp,
		.dummy {
			padding-left: 16px;
			padding-right: 16px;
		}
	}
	.flishode {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
		margin-bottom: 12px;
	}
	h2 {
		margin: 0;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}
	.flytt {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.flytt button {
		width: 28px;
		height: 28px;
		border: 0;
		border-radius: 4px;
		background: transparent;
		color: var(--muted);
		font-size: 18px;
		line-height: 1;
		cursor: pointer;
	}
	.flytt button:hover:not(:disabled),
	.flytt button:focus-visible {
		background: var(--well);
		color: var(--ink);
	}
	.flytt button:disabled {
		opacity: 0.3;
		cursor: default;
	}
	.grep {
		color: var(--muted);
		font-size: 16px;
		letter-spacing: -2px;
		padding: 4px 6px 4px 8px;
		border-radius: 4px;
		cursor: grab;
		user-select: none;
	}
	.grep:hover {
		background: var(--well);
		color: var(--ink);
	}
	.grep:active {
		cursor: grabbing;
	}
	.beroring {
		display: none;
	}
	/* Berøringsskjerm: ingen dra og slipp, større piler. */
	@media (pointer: coarse) {
		.mus,
		.grep {
			display: none;
		}
		.beroring {
			display: inline;
		}
		.flytt button {
			width: 44px;
			height: 44px;
		}
	}
	p {
		margin: 0;
	}
	.tabell {
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
	}
	th {
		font-weight: 500;
		text-align: left;
		color: var(--muted);
		padding: 4px 0;
	}
	td {
		border-top: 1px solid var(--rule);
		padding: 7px 8px 7px 0;
	}
	.h {
		text-align: right;
	}
	td.h span {
		white-space: nowrap;
	}
	.paavei {
		display: block;
	}
	th {
		white-space: nowrap;
	}
	.tom {
		color: var(--muted);
	}
	.spenn {
		margin-top: 4px;
	}
	.vnavn {
		font-weight: 500;
	}
	.sterk {
		font-weight: 600;
	}
	.fot {
		margin-top: 10px;
		font-size: 12px;
		color: var(--muted);
	}
	.varseltekst {
		color: var(--warn);
	}
	.tallrad {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 8px;
	}
	.stort {
		font-size: 28px;
		line-height: 34px;
		font-weight: 700;
	}
	.mellomstort {
		font-size: 22px;
		line-height: 30px;
		font-weight: 700;
	}
	.stort + p,
	.tallrad + p {
		font-size: 13px;
		margin-bottom: 12px;
	}
	.merkelapp {
		font-size: 12px;
		font-weight: 600;
		padding: 2px 8px;
		border-radius: 99px;
	}
	.god {
		background: var(--good-bg);
		color: var(--good);
	}
	.varsel {
		background: var(--warn-bg);
		color: var(--warn);
	}
	.linje {
		border-top: 1px solid var(--rule);
		padding-top: 8px;
		margin-top: 8px;
		font-size: 13px;
	}
	.mellom {
		display: flex;
		justify-content: space-between;
		gap: 8px;
	}
	.po {
		color: var(--accent);
	}
	.tre {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 12px;
	}
	.to {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 12px;
	}
	.etikett {
		font-size: 12px;
		color: var(--muted);
	}
	.graf {
		margin-top: 14px;
	}
	.andel {
		margin-top: 12px;
		height: 8px;
		border-radius: 99px;
		background: var(--well);
		overflow: hidden;
		display: flex;
	}
	.feil {
		color: var(--warn);
	}
	.kilde {
		margin-top: auto;
		padding-top: 12px;
		font-size: 11px;
		color: var(--muted);
	}
</style>
