<script lang="ts">
	let { data } = $props();
	const k = $derived(data.konto);
	const dato = (iso: string) =>
		new Date(iso).toLocaleDateString('nb-NO', {
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
			timeZone: 'Europe/Oslo'
		});
</script>

<svelte:head>
	<title>Konto · Innstillinger – Sentralen</title>
</svelte:head>

<header class="s-head">
	<h1>Konto</h1>
	<p class="les">
		Sentralen har én bruker: eieren, som logger inn med passkey. Mistet passkey: slett radene i
		<span class="mono">passkeys</span> og <span class="mono">sessions</span> på Railway og bruk /oppsett
		igjen.
	</p>
</header>

<section class="kort" aria-labelledby="eier-t">
	<h2 id="eier-t">Eier</h2>
	<div class="rad">
		<div class="navn">E-post</div>
		<div>{k.epost ?? 'Ingen eier ennå'}</div>
		<div></div>
	</div>
</section>

<section class="kort" aria-labelledby="pk-t">
	<h2 id="pk-t">Passkeys</h2>
	{#each k.passkeys as p, i (i)}
		<div class="rad">
			<div class="navn">{p.navn}</div>
			<div class="les">
				Laget {dato(p.laget)}{p.sistBrukt ? ` · sist brukt ${dato(p.sistBrukt)}` : ''}
			</div>
			<div></div>
		</div>
	{:else}
		<p class="pad les">Ingen passkeys.</p>
	{/each}
</section>

<style>
	.navn {
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.pad {
		padding: 12px 18px;
		margin: 0;
	}
</style>
