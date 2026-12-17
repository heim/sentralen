<script lang="ts">
	/** Linjediagram uten akser, for trender. Etikettene står under, i HTML. */
	let {
		verdier,
		etiketter,
		label,
		hoyde = 72
	}: { verdier: number[]; etiketter: string[]; label: string; hoyde?: number } = $props();

	const min = $derived(Math.min(...verdier));
	const max = $derived(Math.max(...verdier));
	const punkter = $derived(
		verdier.map((v, i) => {
			const x = verdier.length > 1 ? (i / (verdier.length - 1)) * 100 : 50;
			const y = max === min ? 50 : 92 - ((v - min) / (max - min)) * 84;
			return `${x},${y}`;
		})
	);
</script>

<figure aria-label={label}>
	<svg
		viewBox="0 0 100 100"
		preserveAspectRatio="none"
		aria-hidden="true"
		style="height: {hoyde}px"
	>
		<polyline
			points={punkter.join(' ')}
			fill="none"
			stroke="var(--accent)"
			stroke-width="2"
			stroke-linejoin="round"
			vector-effect="non-scaling-stroke"
		/>
	</svg>
	<div class="etiketter" aria-hidden="true">
		{#each etiketter as e, i (i)}<span>{e}</span>{/each}
	</div>
</figure>

<style>
	figure {
		margin: 0;
	}
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	.etiketter {
		margin-top: 4px;
		display: flex;
		justify-content: space-between;
		font-size: 10px;
		line-height: 12px;
		color: var(--muted);
	}
</style>
