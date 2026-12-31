# Spela online

Välj [Spela online](https://caripson.github.io/NEXTGEN-PUTT/play/?online). Ange ett smeknamn på högst 18 tecken. Undvik personuppgifter eftersom andra kan spara ditt namn, din avatar och dina slag i repriser. Om flera har samma smeknamn visas platsnummer framför alla namn i rummet.

Du kan spela direkt med en vit boll. Tryck på bollen bredvid namnet för att byta färg och dra för att se den från olika håll. Välj en avatar för att byta märket på bollen. Märket följer med när bollen rullar. Färgen syns också vid avataren i turordningen.

Du ser alltid din egen färg, oavsett vem som startar matchen. Om flera väljer samma färg får de andra lediga färger på din skärm. Därför kan färgerna skilja sig mellan skärmarna. Välj **Mina inställningar** under **Kakor** för att behålla färg och avatar till nästa besök på enheten.

Siffran online räknar anslutna spelare, inklusive dig. Kön visar hur många som just nu söker en motspelare.

- **Privat rum** har plats för två till åtta personer. Värden väljer ett valfritt originalhål, Världstouren med nio hål eller alla 18 hål med Expedition. Dela koden med sex tecken, länken eller QR-koden med dem som ska spela. En länk fyller i rumskoden. Varje besökare väljer själv när hen vill gå med. Alla ser matchlängden innan värden startar. Om värden lämnar före start tar nästa person över.
- **Slumpad 1 mot 1** väljer ett av de nio hålen i Världstouren. Du kan träna i Krabi under tiden. När någon ansluter visas ett meddelande och träningen avbryts, även under ett slag eller en paus. Alla startar matchen på noll slag.

## Under rundan

**Väntar på** visar vem som spelar. När det står **Din tur** kan du slå. Tryck på spelarnamnet eller välj **Paus → Scorekort** för att se ställningen. Under en längre runda syns slag, par och totalen för de hål alla har spelat klart. Växla mellan **1–9** och **10–18** för att läsa hela kortet. Listan under kortet visar slagen på det pågående hålet.

Medan du har pausmenyn eller scorekortet öppet kan andra spela vidare. När sista slaget har visats öppnas resultatet. Inför nästa hål räknar varje enhet ner i sex sekunder. Välj **Nästa hål** för att hoppa över din egen nedräkning. När alla är redo öppnas nästa bana. Startspelaren växlar mellan hålen. Lägst antal slag sammanlagt vinner.

Välj **Lämna matchen** och bekräfta med **Lämna** om du vill avbryta. I en duell avslutas då matchen för er båda. Välj **Stanna kvar** om du råkat trycka fel.

- **Två spelare** avgör en oavgjord match med särspel på en ny bana. Ni spelar ett extra hål i taget tills någon vinner. Det gäller både privata och slumpade dueller. Vid en lång runda blir det särspel först om totalerna är lika efter sista hålet.
- **Returmatch** i en duell kräver två ja till samma längd. I ett privat rum väljer värden längden. I en slumpmatch kan båda föreslå 1, 9 eller 18 hål. Om ni valt olika kan någon tacka ja till den andras förslag. Nästa match börjar på en ny bana med nollställda poäng. **Nej tack** tar dig till lobbyn.
- **Reaktioner** visas bara på duellens resultatskärm. Varje spelare kan skicka en tyst applåd per hål eller gratulera vinnaren efter matchen. Det finns ingen fritextchatt. Använd **Dölj reaktioner** i lobbyn eller ögonknappen vid resultatet för att dölja dem under besöket.
- **Tre till åtta spelare** kan dela segern. Om någon lämnar kan gruppen fortsätta så länge minst två är kvar. Spelformen bestäms när matchen startar.

Vid ett kort nätavbrott försöker den öppna fliken återansluta i samma rum. Vänta kvar i fliken. En omladdning förlorar platsens nyckel. Efter ett avbrott måste ni bekräfta en eventuell returmatch på nytt.

På slutresultatet kan du se matchen igen. Repriserna finns också i huvudmenyn under **Repriser → Matcher**. En spelare som har varit frånkopplad kan sakna enstaka slag. Då visas **Spela inspelade slag**. Reprisen påverkar varken resultatet eller andras skärmar.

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
