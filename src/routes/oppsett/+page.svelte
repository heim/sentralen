<script lang="ts">
	import { startRegistration } from '@simplewebauthn/browser';

	let token = $state('');
	let name = $state('');
	let busy = $state(false);
	let error = $state('');

	const json = { 'content-type': 'application/json' };

	async function register(event: SubmitEvent) {
		event.preventDefault();
		busy = true;
		error = '';
		try {
			const asked = await fetch('/oppsett/options', {
				method: 'POST',
				headers: json,
				body: JSON.stringify({ token })
			});
			if (asked.status === 403) throw new Error('nøkkel');
			if (!asked.ok) throw new Error('options');
			const { challengeId, options } = await asked.json();
			const response = await startRegistration({ optionsJSON: options });
			const verified = await fetch('/oppsett/verify', {
				method: 'POST',
				headers: json,
				body: JSON.stringify({ token, challengeId, response, name })
			});
			if (!verified.ok) throw new Error('verify');
			const { next } = await verified.json();
			window.location.assign(next);
		} catch (e) {
			error =
				e instanceof Error && e.message === 'nøkkel'
					? 'Nøkkelen virker ikke, eller en passkey finnes allerede.'
					: 'Registreringen virket ikke. Prøv igjen.';
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Første passkey – Sentralen</title>
</svelte:head>

<main class="wrap">
	<form class="card" onsubmit={register}>
		<p class="eyebrow">Sentralen</p>
		<h1>Første passkey</h1>
		<p class="muted small">
			Engangsnøkkelen står i SENTRALEN_SETUP_TOKEN på Railway. Den virker bare til første passkey er
			lagret.
		</p>
		<label for="token">Engangsnøkkel</label>
		<input id="token" type="password" autocomplete="off" required bind:value={token} />
		<label for="name">Navn på passkeyen</label>
		<input id="name" type="text" placeholder="F.eks. MacBook" maxlength="60" bind:value={name} />
		<button type="submit" disabled={busy}>Lag passkey</button>
		{#if error}
			<p class="error" role="alert">{error}</p>
		{/if}
	</form>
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
		max-width: 360px;
		background: var(--card);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 28px 24px;
		display: grid;
		gap: 8px;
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
		margin: 0;
		font-size: 22px;
	}
	p {
		margin: 0 0 8px;
	}
	label {
		font-weight: 500;
		font-size: 13px;
	}
	input {
		font: inherit;
		min-height: 40px;
		padding: 8px 10px;
		border: 1px solid #d4d7e2;
		border-radius: 6px;
	}
	button {
		margin-top: 8px;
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
	}
	.error {
		margin: 0;
		color: var(--bad);
	}
</style>
