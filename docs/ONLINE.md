# Spela online

Välj [Spela online](https://caripson.github.io/NEXTGEN-PUTT/play/?online). Ange ett smeknamn på högst 18 tecken och välj en av tio figurer. Siffran online räknar anslutna spelare, inklusive dig. Kön visar hur många som just nu söker en motspelare.

- **Privat rum** har plats för två till åtta personer. Värden väljer ett av de 18 originalhålen. Dela koden med sex tecken, länken eller QR-koden med dem som ska spela. En länk fyller i rumskoden. Varje besökare väljer själv när hen vill gå med. Värden startar matchen. Om värden lämnar före start tar nästa person över.
- **Slumpad 1 mot 1** väljer ett av de nio hålen i Världstouren. Du kan träna i Krabi under tiden. När någon ansluter visas ett meddelande och träningen avbryts, även under ett slag eller en paus. Alla startar matchen på noll slag.
- Ni spelar ett hål och turas om. Öppna spelarnamnet för att se ställningen eller lämna matchen. Vid ett kort nätavbrott försöker den öppna fliken återansluta i samma rum. Vänta kvar i fliken. En omladdning förlorar platsens nyckel.
- På resultatskärmen kan du se matchen igen. Repriserna finns också i huvudmenyn under **Repriser → Matcher**. En spelare som har varit frånkopplad kan sakna enstaka slag. Då visas **Spela inspelade slag**. Reprisen påverkar varken resultatet eller andras skärmar.

## Utveckla lokalt

Installera med `npm ci`. Starta `npm run dev` och `npm run online:dev` i två terminaler. Öppna `/play/?online` i två fönster på Vites lokala adress. Kör Worker på 127.0.0.1 port 8787. Inga konton eller nycklar behövs. Den lokala anslutningen är tänkt för samma dator. Använd den publicerade HTTPS-länken för att skanna med telefon.

- `npm test` testar bland annat bollfysik, regler, alla onlinebanor och laddningsavbrott.
- `npm run test:worker` testar protokollet mot den lokala Worker som körs.
- `npm run online:check` bygger Worker utan att publicera.
- `npm run build` följt av `npm run test:online` testar två oberoende spelare i Chromium och WebKit. Installera webbläsarna med `npx playwright install chromium webkit`. Playwright startar förhandsvisning och lokal Worker vid behov. Använd samma `BASE_PATH` för bygge och test. Kör kötestet endast lokalt.

## Publicera

1. Kopiera `.env.example` till `.env` om filen saknas. Fyll i Cloudflare-konto och en API-token för att publicera Workers på kontot. Kontot behöver en workers.dev-adress och stöd för SQLite-baserade Durable Objects. Spara filen privat. Använd aldrig prefixet `VITE_` för nycklar.
2. Logga in med GitHub CLI och kör `npm run online:secrets` i projektet för att lägga in de två GitHub-hemligheterna. Kontrollera namnen med `gh secret list`. Upprepa vid nyckelbyte.
3. I huvudprojektet kör [Pages](../.github/workflows/pages.yml) testerna före publiceringen på main. Jobbet publicerar [Worker](../worker/index.ts), kontrollerar `/health` och skriver enbart den publika adressen i `dist/online.json` före uppladdningen. För manuell publicering används `BASE_PATH=/NEXTGEN-PUTT/ npm run build` och därefter `npm run online:deploy`. Det sista kommandot uppdaterar den riktiga tjänsten.
4. Kontrollera att länken till lobbyn fungerar och testa ett privat rum med två enheter. Vid egen drift måste `SITE_ORIGIN` i [wrangler.jsonc](../wrangler.jsonc) motsvara webbplatsens ursprung utan sökväg. Anpassa även Vites bassökväg och publiceringsjobb. En statisk kopia utan tjänsten kan fortfarande köra lokala matcher och byggverktyget.

## Så fungerar en match

Webbläsarens separata arbetstråd håller en WebSocket öppen medan grafiken laddas. En gemensam Durable Object fördelar platser och räknar kön. Den skickar bara rumsuppgifter till medlemmar. Matchen väntar tills alla laddat banan. Varje slag kontrolleras mot match, tur och slagnummer. Servern räknar ut resultatet med spelets ordinarie fysik, medan webbläsarna spelar upp slaget. Efter slaget läser båda in serverns bollägen och ställning.

Gränsen för den gemensamma tjänsten är 256 samtidiga anslutningar. Inaktiva rum rensas efter 15 minuter och färdigspelade rum efter tre minuter. En frånkopplad plats reserveras i 45 sekunder. Städningen går normalt var femtonde sekund. Läs om [lagring och delning](STORAGE.md).
