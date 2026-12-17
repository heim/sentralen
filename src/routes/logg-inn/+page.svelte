<script lang="ts">
	import { startAuthentication } from '@simplewebauthn/browser';

	let busy = $state(false);
	let error = $state('');

	const json = { 'content-type': 'application/json' };

	async function signIn() {
		busy = true;
		error = '';
		try {
			const asked = await fetch('/logg-inn/options', { method: 'POST', headers: json, body: '{}' });
			if (asked.status === 429) throw new Error('grense');
			if (!asked.ok) throw new Error('options');
			const { challengeId, options } = await asked.json();
			const response = await startAuthentication({ optionsJSON: options });
			const verified = await fetch('/logg-inn/verify', {
				method: 'POST',
				headers: json,
				body: JSON.stringify({ challengeId, response })
			});
			if (!verified.ok) throw new Error('verify');
			const { next } = await verified.json();
			window.location.assign(next);
		} catch (e) {
			error =
				e instanceof Error && e.message === 'grense'
					? 'For mange forsøk. Vent et minutt.'
					: 'Innloggingen virket ikke. Prøv igjen.';
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Logg inn – Sentralen</title>
</svelte:head>

<main class="wrap">
	<div class="card">
		<p class="eyebrow">Synthshop</p>
		<h1>Sentralen</h1>
		<button type="button" onclick={signIn} disabled={busy}>Logg inn med passkey</button>
		{#if error}
			<p class="error" role="alert">{error}</p>
		{/if}
	</div>
</main>

<style>
	.wrap {
		min-height: 100vh;
		display: grid;
		place-items: center;
		padding: 16px;
	}
	.card {
		width: 100%;
		max-width: 340px;
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 28px 24px;
		display: grid;
		gap: 12px;
	}
	.eyebrow {
		margin: 0;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
	}
	h1 {
		margin: 0 0 8px;
		font-size: 22px;
		letter-spacing: -0.01em;
	}
	button {
		min-height: 44px;
		border: 0;
		border-radius: 6px;
		background: var(--ink);
		color: var(--ground);
		font-weight: 600;
		cursor: pointer;
	}
	button:disabled {
		opacity: 0.6;
		cursor: default;
	}
	.error {
		margin: 0;
		color: var(--bad);
	}
</style>
