# Videoimport i Statistikk V2 beta

Åpne en testkamp under damer eller herrer. **Videoimport** viser en forhåndsvisning av fila fra **Til statistikk** i videoanalysen. Sjekk lag, spillere og sett før lagring. Vent til annen føring og synkronisering er ferdig. Importen krever nett og rettighet til å føre i laget. **Kampklipp** kobler en lokal original til tidskodene. Velg riktig fil for video-ID-en.

## Format

```json
{"format":"rv-video/1","videoId":"syntetisk","events":[{"set":1,"rally":1,"ms":1000,"jersey":"1","type":"srv","code":"E","checked":true}]}
```

| Handling | Type | Koder |
|---|---|---|
| Eget mottak | rec | 0, 1, 2 |
| Motstanders mottak | opp | 0, 1, 2 |
| Serve | srv | F, I, E |
| Angrep | att | 0, 1, 2, B |
| Blokkpoeng | blk | P |
| Blokktouch | btc | T |

Bruk én komplett import per sett og handlingstype. Tid oppgis i millisekunder fra videostart. Importen bruker stats.events og lagrer kilde, sett, ballnummer, tidskode, type og drakt i legacy_id. Ingen video, brukertoken eller signert lenke lagres. Poeng og kampresultat er separate i appen. Kun ett aktivt treff per eget draktnummer godtas.

Kontrollene avvises ved feil filformat, manglende godkjenning, feil tropp eller eksisterende hendelser i samme sett og kategori. Filene er trenerens egne og har ingen digital signatur. Hele innsettingen skjer i ett databasekall under eksisterende tilgangsregler. Den unike nøkkelen for kamp, enhet og sekvens hindrer to parallelle videoimporter av samme type og sett. Samtidig manuell føring kan fortsatt skje mellom kontroll og lagring. Eksisterende leser håndterer inntil 1000 rader, så importen avviser større totaler.

## Lokal test

Åpne damer/index.html?demo&video eller herrer/index.html?demo&video. Denne modusen bruker kun den innebygde testdatabasen i minnet. Bruk drakt 1 til 4. Kjør tester fra roten med Node 22+ og Python med Playwright og Chromium.

```bash
node --test tests/videoimport.test.js
python tests/browser.py
```

Sett RV_EXPORT til samme absolutte filsti i nettlesertestene i begge prosjektene for å teste nøyaktig samme eksportfil. Kjør videotesten først.

## Samlet demo

Bygg en separat HTML-fil av de to utsjekkede grenene. Fila inneholder de valgte analysedataene, så oppbevar den privat. Den kjører helt lokalt med syntetisk spillerstall og uten en Supabase-klient. «Til statistikk» åpner importen direkte i den innebygde demoen. Bruk drakt 1–11. Last inn siden på nytt for å tømme demokampen. Husk å lagre trenerarbeidet først.

```bash
python tools/demo.py ../Volleyball-videoanalyse/viewer/index.html /tmp/Randaberg-demo.html
python tests/demo.py /tmp/Randaberg-demo.html
```
