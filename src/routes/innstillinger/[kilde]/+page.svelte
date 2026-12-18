<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	const s = $derived(data.side);
	const kanLagre = $derived(data.nokkel === 'ok');
	let redigerer = $state<string | null>(null);
	let sender = $state(false);

	const svar = $derived(
		form && (form.handling === 'lagre' || form.handling === 'fjern')
			? (form as { handling: string; felt?: string; feil?: string; ok?: boolean })
			: null
	);
	const test = $derived(
		form?.handling === 'test' ? (form as { ok: boolean; melding: string }) : null
	);

	const send = () => {
		sender = true;
		return async ({
			result,
			update
		}: {
			result: { type: string };
			update: (o?: { reset?: boolean }) => Promise<void>;
		}) => {
			await update({ reset: false });
			if (result.type === 'success') redigerer = null;
			sender = false;
		};
	};
	const fokus = (n: HTMLInputElement) => n.focus();
	const tid = (iso: string) =>
		new Date(iso).toLocaleString('nb-NO', {
			day: '2-digit',
			month: '2-digit',
			year: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			timeZone: 'Europe/Oslo'
		});
</script>

<svelte:head>
	<title>{s.navn} · Innstillinger – Sentralen</title>
</svelte:head>

<header class="s-head">
	<div class="tittel">
		<h1>{s.navn}</h1>
		{#if s.klar}<span class="chip chip-ok">Koblet til</span>{:else}<span class="chip chip-av">
				Ikke satt opp
			</span>{/if}
	</div>
	<p class="les">
		Adressen og lesenøkkelen tavla bruker mot {s.navn}. Nøkkelen er {s.beskrivelse}. Uten nøkkel
		viser flisene dummy-data.
	</p>
</header>

<section class="kort" aria-labelledby="nokler-t">
	<h2 id="nokler-t">Nøkler <span class="les etikett">Kryptert</span></h2>
	{#if data.nokkel === 'mangler'}
		<p class="pad feil" role="status">
			CREDENTIAL_ENC_KEY er ikke satt på Railway – ingenting kan lagres her.
		</p>
	{:else if data.nokkel === 'ugyldig'}
		<p class="pad feil" role="status">
			CREDENTIAL_ENC_KEY er ugyldig (må være 32 byte i base64) – ingenting kan lagres her.
		</p>
	{:else if s.ulesbar}
		<p class="pad les" role="status">
			Nøkkelen er lagret med en annen krypteringsnøkkel – legg den inn på nytt.
		</p>
	{/if}
	{#each s.felter as f (f.felt)}
		{@const meg = svar?.felt === f.felt ? svar : null}
		<div class="rad">
			<div class="navn">{f.navn}</div>
			<div class="verdi">
				{#if redigerer === f.felt}
					<form method="POST" action="?/lagre" class="rediger" use:enhance={send}>
						<input type="hidden" name="felt" value={f.felt} />
						<input
							class="input"
							type={f.hemmelig ? 'password' : 'text'}
							name="verdi"
							autocomplete="off"
							value={f.hemmelig ? '' : (f.verdi ?? '')}
							placeholder={f.hemmelig ? 'Ny nøkkel' : ''}
							aria-label={f.navn}
							use:fokus
						/>
						<button class="knapp" type="submit" disabled={sender}>Lagre</button>
						<button class="knapp" type="button" onclick={() => (redigerer = null)}>Avbryt</button>
						{#if f.satt}
							<button class="knapp" type="submit" formaction="?/fjern" disabled={sender}>
								Fjern
							</button>
						{/if}
					</form>
				{:else if f.hemmelig}
					<span class:les={!f.satt && !f.fraRailway}>
						{f.satt
							? f.hemmelig && s.ulesbar
								? 'Kan ikke leses'
								: '••••••••'
							: f.fraRailway
								? 'Fra Railway-variabelen'
								: 'Ikke satt'}
					</span>
				{:else}
					<span class="mono">{f.verdi}</span>
					{#if !f.satt}<span class="les small"> · standard</span>{/if}
				{/if}
				{#if meg?.feil}
					<p class="feil" role="alert">{meg.feil}</p>
				{:else if meg?.ok}
					<p class="ok" role="status">{meg.handling === 'fjern' ? 'Fjernet.' : 'Lagret.'}</p>
				{/if}
			</div>
			<div class="handling">
				{#if kanLagre && redigerer !== f.felt}
					<button
						class="knapp"
						type="button"
						disabled={sender}
						onclick={() => (redigerer = f.felt)}
					>
						Endre
					</button>
				{/if}
			</div>
		</div>
	{/each}
	{#if s.oppdatert}<p class="pad les small">Sist endret {tid(s.oppdatert)}</p>{/if}
</section>

<section class="kort" aria-labelledby="test-t">
	<h2 id="test-t">Test tilkoblingen</h2>
	<form method="POST" action="?/test" class="pad fot" use:enhance={send}>
		<button class="knapp" type="submit" disabled={sender}>Test {s.navn} nå</button>
		<span class="les">Spør {s.navn} med adressen og nøkkelen over. Ingen tall vises.</span>
	</form>
	{#if test}
		<p class="pad {test.ok ? 'ok' : 'feil'}" role="status">{test.melding}</p>
	{/if}
</section>

<style>
	.tittel {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.etikett {
		font-weight: 400;
		font-size: 12px;
		margin-left: 6px;
	}
	.navn {
		font-weight: 600;
	}
	.verdi {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.rediger {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}
	.pad {
		padding: 12px 18px;
		margin: 0;
	}
	.fot {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		align-items: center;
	}
</style>
