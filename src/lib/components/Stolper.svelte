<script lang="ts">
	/** Stolpediagram: én stolpe per verdi, høyeste fyller høyden. Siste stolpe er uthevet. */
	let {
		verdier,
		etiketter,
		label,
		hoyde = 96
	}: { verdier: number[]; etiketter: string[]; label: string; hoyde?: number } = $props();

	const max = $derived(Math.max(1, ...verdier));
</script>

<figure aria-label={label}>
	<div class="stolper" style="height: {hoyde}px">
		{#each verdier as v, i (i)}
			<div class="kol" title="{etiketter[i]}: {v}">
				<span class="tall">{v}</span>
				<span
					class="stolpe"
					class:siste={i === verdier.length - 1}
					style="height: {Math.max(2, (v / max) * (hoyde - 16))}px"
				></span>
			</div>
		{/each}
	</div>
	<div class="etiketter" aria-hidden="true">
		{#each etiketter as e, i (i)}<span>{e}</span>{/each}
	</div>
</figure>

<style>
	figure {
		margin: 0;
	}
	.stolper,
	.etiketter {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		gap: 4px;
	}
	.stolper {
		align-items: end;
	}
	.kol {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		height: 100%;
	}
	.tall {
		font-size: 10px;
		line-height: 14px;
		color: var(--muted);
	}
	.stolpe {
		display: block;
		width: 100%;
		max-width: 22px;
		border-radius: 2px 2px 0 0;
		background: #c3cbf7;
	}
	.stolpe.siste {
		background: var(--accent);
	}
	.etiketter {
		margin-top: 4px;
		font-size: 10px;
		line-height: 12px;
		color: var(--muted);
		text-align: center;
	}
</style>
