<script lang="ts">
	let { data } = $props();
	const etikett = { ok: 'OK', varsel: 'Se her', av: 'Av' } as const;
</script>

<svelte:head>
	<title>Innstillinger – Sentralen</title>
</svelte:head>

<header class="s-head">
	<h1>Oversikt</h1>
	<p class="les">
		Hva tavla henter fra, og om det er satt opp. Nøklene legges inn under hver kilde og lagres
		kryptert.
	</p>
</header>

<section class="kort" aria-labelledby="status-t">
	<h2 id="status-t">Status</h2>
	{#each data.rader as r (r.id)}
		<div class="rad">
			<div class="sterk">
				{#if r.lenke}<a href={r.lenke}>{r.navn}</a>{:else}{r.navn}{/if}
			</div>
			<div class="les">{r.tekst}</div>
			<div><span class="chip chip-{r.tilstand}">{etikett[r.tilstand]}</span></div>
		</div>
	{/each}
</section>

<style>
	.sterk {
		font-weight: 600;
	}
</style>
