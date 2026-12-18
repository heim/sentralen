<script lang="ts">
	/**
	 * Linjediagram uten akser, for trender. Etikettene står under, i HTML. En verdi som er `null`,
	 * holder plassen sin og gir et hull i linjen; et punkt uten naboer tegnes som en prikk.
	 */
	let {
		verdier,
		etiketter,
		label,
		hoyde = 72
	}: { verdier: (number | null)[]; etiketter: string[]; label: string; hoyde?: number } = $props();

	const tall = $derived(verdier.filter((v): v is number => v !== null));
	const min = $derived(Math.min(...tall));
	const max = $derived(Math.max(...tall));

	/** Sammenhengende biter av linjen, hver som en liste med [x, y]. */
	const biter = $derived.by(() => {
		const ut: [number, number][][] = [];
		let bit: [number, number][] = [];
		verdier.forEach((v, i) => {
			if (v === null) {
				if (bit.length) ut.push(bit);
				bit = [];
				return;
			}
			const x = verdier.length > 1 ? (i / (verdier.length - 1)) * 100 : 50;
			const y = max === min ? 50 : 92 - ((v - min) / (max - min)) * 84;
			bit.push([x, y]);
		});
		if (bit.length) ut.push(bit);
		return ut;
	});
</script>

<figure aria-label={label}>
	<svg
		viewBox="0 0 100 100"
		preserveAspectRatio="none"
		aria-hidden="true"
		style="height: {hoyde}px"
	>
		{#each biter as bit, i (i)}
			{#if bit.length > 1}
				<polyline
					points={bit.map(([x, y]) => `${x},${y}`).join(' ')}
					fill="none"
					stroke="var(--accent)"
					stroke-width="2"
					stroke-linejoin="round"
					vector-effect="non-scaling-stroke"
				/>
			{:else}
				<line
					x1={bit[0][0]}
					y1={bit[0][1]}
					x2={bit[0][0]}
					y2={bit[0][1]}
					stroke="var(--accent)"
					stroke-width="6"
					stroke-linecap="round"
					vector-effect="non-scaling-stroke"
				/>
			{/if}
		{/each}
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
