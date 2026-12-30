# Bygg vidare på NEXTGEN PUTT

Den kortaste vägen är att [öppna Course Studio](https://caripson.github.io/NEXTGEN-PUTT/play/?studio), välja en mall och exportera ett eget hål. Det behövs inget konto. Vill du skapa en ny typ av föremål, ett fysiskt hinder eller ett helt landskap är de separata delar av projektet.

[Interaktiv modulguide](https://caripson.github.io/NEXTGEN-PUTT/#develop) · [Bygguide](STUDIO.md) · [Banformat](COURSE_FORMAT.md) · [Fysik](PHYSICS.md) · [Köra och publicera](PUBLISHING.md) · [Contributing](../CONTRIBUTING.md)

## 1. Börja med en bana

Klona repot. Använd Node.js 22 från 22.13 eller Node.js 24 eller senare.

```sh
git clone https://github.com/Caripson/NEXTGEN-PUTT.git
cd NEXTGEN-PUTT
npm ci
npm run dev
```

Öppna adressen som Vite skriver ut. Välj **Bygg bana** och öppna **Soltemplet**. Flytta koppen, välj **Provspela** och exportera din version. Importera den igen. Spelet ger kopian ett eget lokalt id. En pågående runda behåller sin egen banversion.

Öppna en andra terminal i projektmappen. Följande tre kommandon läser den ordnade världstouren, provar ett slag på det oförändrade Soltemplet och granskar en miss i Kristallagunen. Det sista kommandot ska ge felkod 1.

```sh
npm run holecheck -- public/examples/world-tour.ngputt.json --sv
npm run holecheck -- public/examples/temple.ngputt.json --sv --seed 1 --shot 1.04 0.49 0
npm run holecheck -- public/examples/lagoon.ngputt.json --sv --shot 0 0.05 0
```

Byt filnamnet till din egen export. Skriv `npm run holecheck -- --help --sv` för en påminnelse om argumenten. Ta bort `--sv` för att se resultat och filfel på engelska. En triangel är en varning och ett kryss betyder att kontrollen misslyckades. Med `--hole 2` väljer du det andra hålet i en spellista. Slag räknas från det valda hålets tee med samma villkor som i ett fristående provspel. Ange `--shot` en gång per försök och därefter riktning i grader medurs från −Z, kraft i intervallet (0, 1] och antalet steg om 1/120 sekund från att spelaren blev redo. Hämta kommandon och frö från ett genomfört provspel under **Kontroll → Exakta slag för holecheck**. Klistra in dem efter filnamnet. Värdena i sammanfattningen är avrundade. Utan slag kontrolleras filen och geometrin. Verktyget läser bara data. En verifiering i editorn kräver fortfarande ett genomfört lokalt provspel.

### Låt alla sex datorerna prova din bana

Kör [jämförelsen](../tools/benchmark.ts) med ett eller flera exporterade hål eller en spellista. Byt ut sökvägen här mot din egen fil. Om namnet innehåller mellanslag behöver du citattecken runt sökvägen.

```sh
npm run benchmark -- docs/examples/faraos-vik.ngputt.json --sv
```

Varje dator spelar hålet med samma 30 startfrön. Tabellen visar medelantal slag inklusive plikt, antalet försök i kopp och den längsta söktiden. Gränsen på åtta slag gäller även här. Jämför samma nivå före och efter att du ändrar hålet. Om en nybörjare ofta missar en smal passage kan du till exempel bredda den och prova igen. I terminalen får nivån göra alla sina provslag utan tidspress. I spelet kan en tidsgräns korta sökningen.

Du får en rad per försök i `.artifacts/studio-results.json`. `source.file` anger vilken fil du skickade in och `source.position` vilket hål i filen som testades. Båda börjar på ett. `water` räknar vattenplikt, `shots` är resultatet med plikt och maxgräns, `finished` visar om bollen gick i kopp. Fältet `holecheck` innehåller argumenten för att upprepa just den serien. Här är Masters första försök på Faraos vik.

```sh
npm run holecheck -- docs/examples/faraos-vik.ngputt.json --sv --hole 1 --seed 1729 --shot -4.343739493344742 0.9643390327301854 139 --shot 160.35427948909796 0.6490198719194944 139
```

Spara en kopia av resultatfilen om du vill jämföra. Nästa lyckade körning med egna banor ersätter filen. Originalen och tourens resultat lämnas orörda. Utan filnamn kör `npm run benchmark` hela världstouren och uppdaterar dess [resultat](AI_RESULTS.md). [Exempel med tio exporter och alla provslag](QA-1.2.md#samma-prov-på-tio-banfiler-från-byggaren).

### Lägg till ett spelbart hål på välkomstsidan

Ett enda filbidrag räcker. I [exempelgalleriet](https://caripson.github.io/NEXTGEN-PUTT/#bonus) är varje bild ett lokalt matchval och **Redigera** öppnar en egen kopia. Testa [Faraos vik](https://caripson.github.io/NEXTGEN-PUTT/play/?match=faraos-vik) eller [bygg om hålet](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=faraos-vik). Båda använder [samma fil](examples/faraos-vik.ngputt.json).

1. Provspela ett eget hål till koppen och välj **Exportera**. Välj ett hål åt gången. Spara filen i [docs/examples/](examples/) som exempelvis `min-bana.ngputt.json`. Välj ett ledigt namn med små bokstäver a–z, siffror och ett bindestreck mellan ord. Delen före `.ngputt.json` får vara högst 64 tecken. Inuti filen kan banan heta exempelvis *Över ån*.
2. Starta om `npm run dev` eller bygg med `npm run build`. [Filkontrollen](../tools/showcase.ts) använder projektets importör och validerar geometrin. Den stoppar ogiltiga filer, spellistor och namn som krockar med platser eller inbyggda mallar. Även `world-tour`, `kust-till-kust`, `round`, `build`, `learn` och `examples` är reserverade. Världstouren påverkas inte.
3. Öppna `/#bonus` på din lokala server. Samma hål visas i [Bygg bana → Exempel](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=examples) via `/play/?studio=examples`. Välj det tillsammans med ett annat för att prova en lokal match. Matchen finns nu på `/play/?match=min-bana` och editorn på `/play/?studio=min-bana`. Vid publicering under en projektmapp lägger du till prefixet framför dessa sökvägar. En direktlänk kan bara välja bland filer som ingick i bygget.
4. Till en början visas en flagga. För en egen bild installerar du [verktygen för förhandsbilder](PUBLISHING.md#from-a-clean-checkout), kör `ONLY=bonus-min-bana npm run postcards` i ett skal som stöder den syntaxen och bygger om. Verktyget läser din export och renderar den i 3D. Lägg med `src/welcome/pictures/bonus-min-bana.webp` i bidraget och ta en ny bild om banan ändras.
5. Kör `npm run check`. Bifoga gärna de provade slagkommandona i ändringsförslaget. Geometrikontrollen kan hitta en felplacerad kopp. Den kan inte avgöra om en spelare klarar ett svårt hopp.

#### Prova med Över ån

[Öppna provhålet i spelet][over-an] för att spela det eller spara en egen kopia. Länken använder samma format som **Dela länk** i editorn. Du kan också [hämta själva banfilen](measurements/1.2/min-bana.ngputt.json) och importera den.

Över ån byggdes i 1.1 genom att flytta Kristallagunen till Kyoto, justera ljuset och ställa ut en lykta. Kör följande i en ren klon efter `npm ci`. Det första kommandot är ett inspelat provslag som ska gå i kopp. Det andra kopierar hålet till galleriet om filnamnet är ledigt.

```sh
npm run holecheck -- docs/measurements/1.2/min-bana.ngputt.json --sv --seed 2582115889 --shot -1.5948163982740198 0.47148617261633613 139
cp -n docs/measurements/1.2/min-bana.ngputt.json docs/examples/
npm run build
npm run preview
```

Välj **Över ån** under bonushålen på välkomstsidan. Du kan välja mellan att spela, öppna en kopia i editorn eller hämta filen. Vill du byta flaggan mot en bild, stoppa förhandsvisningen med Ctrl+C och följ steg 4 ovan. Bygg sedan om och starta förhandsvisningen igen.

[Flagga](screens/1.2/example-flag.jpg) · [Med förhandsbild](screens/1.2/example-card.jpg) · [Spelarens vy](screens/1.2/example-play.jpg) · [Redigera samma hål](screens/1.2/example-copy.jpg)

Detta flöde gäller bidrag i en klon av koden. När du spelar på GitHub Pages förblir dina egna hål lokala tills du själv väljer att dela exporten. En export blir aldrig publicerad genom att du trycker på **Spara** eller **Provspela**.

### Samma hål i flera miljöer med TypeScript

[Spela Norrskensbukten](https://caripson.github.io/NEXTGEN-PUTT/play/?match=norrskensbukten) · [Öppna i byggaren](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=norrskensbukten) · [Källkod för hålet](../tools/aurora.ts) · [Färdig banfil](examples/norrskensbukten.ngputt.json)

[![Norrskensbukten, översikt med två alternativa vägar](screens/1.2/norrsken-overview.jpg)](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=norrskensbukten)

Kör följande från projektmappen. Det första kommandot återskapar hålet i **Höglandskusten** i filen `.artifacts/aurora.ngputt.json`. Det andra kontrollerar att det går att nå koppen via bron med en vanlig putt.

```sh
npx tsx tools/aurora.ts
npm run holecheck -- .artifacts/aurora.ngputt.json --sv --seed 2026 --shot -0.8 0.59 120
```

Välj sedan tre platser i spelordning. Varje körning ersätter bara filen i `.artifacts`. Det andra kommandot spelar via grottan i Krabi. De tre talen efter `--shot` anger riktning i grader, andel av full kraft och väntetid i 120-delar av en sekund.

```sh
npx tsx tools/aurora.ts highlands krabi cenote
npm run holecheck -- .artifacts/aurora.ngputt.json --sv --hole 2 --seed 2026 --shot -36.5 0.82 120 --shot 6 0.07 120
```

Välj **Bygg bana → Importera** och öppna filen. På Mac visar **⌘ ⇧ .** dolda mappar i filväljaren. De tre hålen hamnar i **Mina banor** och hela rundan i **Spellistor**. Alla delar går att redigera separat.

Du kan även [hämta den färdiga rundan](measurements/1.2/three-places.ngputt.json) med **Download raw file**. Nedan syns samma 53 delar i en och samma lokala match. [Öppna scorekortet](screens/1.2/aurora-result.jpg).

| 1 · Höglandskusten | 2 · Krabi | 3 · Den gömda grottsjön |
| --- | --- | --- |
| [![Start i månsken](screens/1.2/aurora-highlands.jpg)](screens/1.2/aurora-highlands.jpg) | [![Start i Krabi](screens/1.2/aurora-krabi.jpg)](screens/1.2/aurora-krabi.jpg) | [![Start vid grottsjön](screens/1.2/aurora-cenote.jpg)](screens/1.2/aurora-cenote.jpg) |

I [generatorn](../tools/aurora.ts) omvandlar `deck` hörn i meter till en redigerbar yta. Ett tredje värde `true` lämnar kanten till nästa hörn öppen. `bend` hämtar slutpunkt och vinkel från samma `trackSection` som spelet använder. Där börjar nästa bit. `prop` lägger ut dekorationer på det aktuella lagret. Prova att ändra färgen på strålkastaren ovanför bron eller ett stopp i hindrets `route.pins`. Kör generatorn igen och importera en ny kopia för att jämföra. [Provet för exempelhålen](../tests/bonus.test.ts) visar hur du kan kontrollera en hel serie.

### Rundbyggaren och de färdiga rundorna

[Bygg en runda utan kod](ROUND.md) eller följ ett byte av hål genom modulerna.

1. [RoundWorkshop](../src/ui/RoundWorkshop.tsx) läser in en bana från biblioteket, touren eller exemplen. En knapp och ett drag i listan använder samma modell för ordningen.
2. [Arranger](../src/editor/arranger.ts) äger listan, markeringen och historiken. Varje plats har sitt eget innehåll. Börjar du redigera en av två kopior registreras ett helt besök i editorn som ett ångringssteg. [Testerna](../tests/arranger.test.ts) provar bland annat just det.
3. [Biblioteket](../src/storage/courses.ts) sparar utkast och färdiga rundor i IndexedDB. Den vanliga banfilen innehåller namn och en ordnad följd av hål. Det går att öppna den i en annan webbläsare utan att flytta databasen.
4. Till en [lokal match](../src/rules/setup.ts) skickar byggaren den aktuella ordningen. Därifrån gäller samma slagregler och samma övergång till nästa hål som för andra spellistor.

Vill du lägga till en permanent knapp för en egen runda i din version? Exportera rundan från byggaren. Lägg filen som `public/examples/min-runda.ngputt.json` och registrera `min-runda` med exakt namn, hålantal och par i [listan över rundor](../src/course/rounds.ts). Ange motiv och beskrivning för det nya kortet i [RoundShelf](../src/ui/RoundShelf.tsx) och båda språkfilerna. [Byggprovet](../tools/static.ts) öppnar varje registrerad fil och jämför metadata och spelbarhet. Prova sedan `play/?match=min-runda` och `play/?studio=min-runda`. [Webbläsarprovet](../tests/browser/arranger.spec.ts) visar hur du kan jämföra spelordning och original efter en ändring.

### Utöka byggaren

En ny ritfunktion kan bygga på befintliga delar. [Frihand](../src/editor/freehand.ts) omvandlar pekrörelsen till punkter. [Banritaren](../src/editor/route.ts) räknar ut tangentpunkter, höjder och radier. [Utkastet](../src/editor/draft.ts) sparar hela ändringen i ett ångringssteg. [Återläsningen](../src/editor/recover.ts) hittar kurvorna i vanliga banfiler så att en importerad sträcka går att ändra igen.

- Lägg geometrin i en fristående funktion som tar in vanliga TypeScript-värden. Ta med filen i [tsconfig.core.json](../tsconfig.core.json). Prova både ett giltigt bygge och ett avbrutet försök som lämnar utkastet orört.
- Registrera verktyget i [kommandolistan](../src/ui/commands.ts). Håll pekgest och förhandsvisning i [Studio](../src/editor/studio.ts) och [ritstödet](../src/editor/guides.ts). Lägg knappar och texter i React respektive språkfilerna.
- Testa import, låsta lager, markering, ångra och gör om. [Snabbbygge](../src/editor/quickBuild.ts) och [den guidade byggaren](../src/editor/lesson.ts) använder samma byggdelar och kan återanvända funktionen. Kör `npm run test:builder` efter ändringar i de verktygen.
- [Hindrens rörelser](../src/course/kinematics.ts) delar lägen och hastigheter med simuleringen. [Slagkartan](../src/editor/spread.ts) provar spelkommandon genom [analysarbetaren](../src/editor/study-worker.ts). [Delningslänkar](../src/storage/link.ts) läser om den slutliga banfilen genom samma importör som filväljaren.

## 2. Följ en del från fil till spel

Vill du kontrollera hela delbiblioteket efter en ändring? Starta det lokala produktionsbygget och kör [delprovet](../tools/catalogue.ts) med `npx tsx tools/catalogue.ts`. Det trycker på varje kort i **Delar**, placerar föremålet och öppnar byggtipset. Det kontrollerar sedan att delarna finns kvar efter export, import och omladdning. [Kommandon för båda språken](PUBLISHING.md).

På [välkomstsidan](https://caripson.github.io/NEXTGEN-PUTT/#develop) kan du välja **Ett nytt hål**, **Ett miljöföremål**, **Ett spelbart hinder** eller **En ny miljö**. Varje val länkar till fem av projektets filer med ett kort råd om var du kan börja. Om du vill börja med en viss del kan du också öppna [delbiblioteket](https://caripson.github.io/NEXTGEN-PUTT/#studio), välja den och trycka på **Visa koden**. Se guiden för spelbara hinder på [dator](screens/1.2/develop.jpg) eller [telefon](screens/1.2/develop-phone.jpg).

[Soltemplet](../public/examples/temple.ngputt.json) har både dekorativa pyramider och en spelbar pyramidport. De visar två sätt att bygga på samma bana.

| Vad du vill lägga till | Börja här | Vad som händer |
| --- | --- | --- |
| Ett nytt hål | [Studio](STUDIO.md) eller [mallar](../src/editor/scenes.ts) | [Importören](../src/course/format.ts) läser filen. [Geometrin](../src/course/geometry.ts) räknar ut spelytor, väggar, rörliga delar och fästpunkter. |
| En dekoration | [Föremål](../src/course/objects.ts) | Biblioteket får sökning, placering, pensel, höjd och bas. Modellen ritas med övrig dekor. |
| Ett fysiskt hinder | [Hindermått](../src/course/obstacles.ts) | Spelaren, datorn, bollbanan och testerna använder samma kollisioner. |
| En ny plats | [Miljöregister](../src/render/environments.ts) | Ett separat 3D-paket laddas när platsen öppnas. Tävlingsordningen styrs av en egen lista. |
| En vy, meny eller övning | [Gränssnitt](../src/ui/) och [välkomstsida](../src/welcome/) | Välkomstsidans [övningsgreen](../src/welcome/green.ts) kör bollmodellen utan att starta 3D-spelet eller skriva till en match. |

### Hur delarna samverkar

```mermaid
flowchart TD
    A["Tourfil eller exporterat hål"] --> B["Läs och kontrollera banan"]
    B --> C["Hålets data i meter"]
    D["Course Studio"] --> C
    C --> E["Spelytor, stöd, väggar och öppningar"]
    C --> F["Plats, väder och dekor"]
    E --> G["Bollfysik, 120 steg per sekund"]
    E --> H["Fästpunkter i editorn"]
    E --> I["3D-vy"]
    F --> I
    J["Spelarens slag"] --> G
    K["Datorns provslag i en worker"] --> G
    L["Välkomstsidans provputt"] --> G
    G --> M["Händelser och bollens läge"]
    M --> N["Spelregler och scorekort"]
    M --> O["Inspelat slag"]
    M --> I
```

Pilarna visar vilken information nästa steg använder. Varje provslag får en egen simulering. Bara slag som matchen har tagit emot ändrar turordningen. Vid repris läser [uppspelaren](../src/replay/timeline.ts) redan inspelade lägen.

#### Var ska min ändring ligga?

[Guiden](../src/welcome/index.tsx) och [spelet](../src/main.tsx) har egna ingångar. De delar exempelvis språkknapp, inställningar, banformat och bollmodell. [Spelets samordnare](../src/game.ts) växlar vy, tar emot kommandon och kopplar samman delarna. Lägg själva beräkningen eller regeln i modulen som äger den.

| Om du vill ändra | Börja med | Kontrollera också |
| --- | --- | --- |
| Hur en spelare laddar ett slag | [Inmatning](../src/input/controls.ts) | [Avbrutna drag](../tests/browser/putt.spec.ts), [mellanslag och poäng](../tests/browser/matrix.spec.ts) |
| Hur datorn hittar en väg och väljer tidpunkt | [Vägar](../src/ai/navigation.ts), [slagval](../src/ai/planner.ts) och [worker](../src/ai/worker.ts) | [Ett nytt U-format hål](../tests/browser/uturn.spec.ts) och [sex datornivåer](../tests/browser/levels.spec.ts) |
| När en putt kostar plikt eller turen går över | [Match](../src/rules/match.ts) | [Regelprov](../tests/match.test.ts) och [sparad runda](../src/storage/rounds.ts) |
| Hur ett bygge kan ångras eller sparas | [Utkast](../src/editor/draft.ts), [pensel](../src/editor/brush.ts) och [lokala banor](../src/storage/courses.ts) | [Versionsprov](../tests/browser/versions.spec.ts) |
| Vad som syns eller hörs när bollen träffar något | [3D-värld](../src/render/world.ts) och [ljud](../src/audio/soundscape.ts) | [Inspelning](../src/replay/timeline.ts) och [reprisprov](../tests/replay.test.ts) |

Ett slag är ett litet gränssnitt mellan modulerna. Både [människans styrning](../src/input/controls.ts) och [datorns styrning](../src/ai/opponent.ts) leder till samma [`Shot`](../src/simulation/physics.ts) med `yaw`, `power` och `tick`. Vid spel godkänner `commit` ett slag, ger det ett löpnummer och sparar startläget i matchen. När bollen stannat eller lämnat banan tar `settle` emot utfallet en gång för det numret. En ny styrmetod kan alltså använda samma regler, sparfiler och repriser.

Även vyn i byggaren går att ändra fristående. [Rutnätet](../src/render/grid.ts) ligger i 3D-världen. [Markeringarna](../src/editor/guides.ts) ritas i SVG med koordinater från samma kamera. [Pekstyrningen](../src/editor/studio.ts) räknar tillbaka från skärmens pixlar till banans mått. [Webbläsartestet](../tests/browser/framing.spec.ts) drar en lång bana i sidled och jämför startpunkt, flagga och rutnät direkt i bilden.

### Lägg till en dekoration

Prova att ge byggaren en pollare i trä med mässingskrage. Den går att hitta via sökfältet och färgsätta. Den påverkar inte putten. Du kan köra exemplet i en ren klon av 1.3 eller följa ändringarna för hand.

#### Prova den färdiga ändringen

[Öppna ändringarna i de sex källfilerna](mods/pollare.patch). Kör följande från projektets rot i en egen klon med Node.js och Git. Har du redan installerat paket och Chromium kan du hoppa över de två första raderna.

```sh
npm ci
npx playwright install --only-shell chromium
git apply --check docs/mods/pollare.patch
git apply docs/mods/pollare.patch
npm run courses
npm run previews -- bollard
npm run check
npm run preview
```

Öppna **Bygg bana**, välj en bana och sök efter **Pollare**. På engelska heter den **Bollard**. Placera den vid kanten på en brygga, växla till **3D** och prova en annan färg. Du kan använda **Ångra** och **Gör om** innan du exporterar. Lägg till en sarg om bollen ska studsa.

![Pollaren vid bryggan i Över ån med färgval och förhandsbild](screens/1.2/pollare.jpg)

I den här kopian finns 102 delar. Vanliga 1.3 har 101 och avvisar en fil som innehåller en okänd del. Dela en bana med pollaren med någon som också har installerat delen, eller ta bort den före export. [Ett nytt hål som använder befintliga delar](#prova-med-över-ån) fungerar direkt i vanliga spelet.

#### Skapa en egen del steg för steg

Välj ett permanent id som är unikt bland både bandelar och dekor. Om du redan provat patchen kan du följa ändringarna med `git diff -- src`.

1. Registrera `bollard: item('details', 0.78, 0.21),` i `objects` i [objects.ts](../src/course/objects.ts). Måtten är standardhöjd i meter och horisontell radie som andel av höjden. Ett fjärde argument `true` placerar flytande föremål vid vattenytan. Lägg till `bollard: '#855138'` i `objectTints` om färgen ska kunna ändras.
2. Lägg till `bollard: 'Pollare'` och `bollard: 'Bollard'` i `decors` i [svenska](../src/lang/sv.ts) och [engelska](../src/lang/en.ts).
   Ge föremålet ett byggtips i [parts-sv.ts](../src/lang/parts-sv.ts) och [parts-en.ts](../src/lang/parts-en.ts) om du vill förklara hur det kan placeras. Samma tips visas på välkomstsidan och i editorn. Utan ett eget tips visas en upplysning om dekor.

3. Infoga följande gren i `switch (p.decor)` i [details.ts](../src/render/objects/details.ts). Kategorin `details` väljer redan denna funktion via [props.ts](../src/render/props.ts).

```ts
case 'bollard': {
  solid(wood, 'round', 0, 0.48, 0, 0.32, 0.96, 0.32, p.color ?? '#855138')
  solid(metal, 'round', 0, 0.84, 0, 0.35, 0.09, 0.35, '#d8a557')
  solid(metal, 'round', 0, 0.97, 0, 0.38, 0.06, 0.38, '#8e6433')
  break
}
```

[Modellverktygen](../src/render/objects/kit.ts) räknar om lokala koordinater till spelets meter och sköter rotation och spegling. `solid` tar materialgrupp, form, mittpunkt, storlek längs X/Y/Z och färg. Det ger en gemensam instansgrupp för alla likadana delar på banan. Använd `rnd()` från modellen för repeterbara variationer. En detalj blir då lika efter omladdning. Om den ska påverka bollen behöver den även fysisk geometri.

4. Kör `npm run courses` för det utökade schemat och `npm run previews -- bollard` för den nya miniatyren. Utelämna `-- bollard` om du vill skapa om alla delbilder. Välj **Detaljer** och prova placering, pensel, spegling, ångra och filrundtur. [Katalogtestet](../tests/objects.test.ts) granskar båda språkfilerna, miniatyrerna, sökningen och importen.

### Bygg ett hinder

Följ gärna `pyramidGate` från [grundmått](../src/course/model.ts) till [passage](../src/course/obstacles.ts), [kollisionsytor](../src/course/geometry.ts) och [3D-modell](../src/render/objects/obstacles.ts). Bredd och höjd avser den fria öppningen. För grottan bildar samma takprofil både valvet och de lutande kollisionsytorna. Taket går att lyfta i planvyn.

- Välj ett id i `obstacles` eller `passageTools` och ange standardmått i `part()`. Låt mått och beräkningar bo i banmodulen. Lägg till en gren i `compile` för nya former. Följ `slider` om hindret rör sig. Beräkna läge och hastighet från simuleringsklockan.
- Kontrollera [validering](../src/course/validate.ts), [markering](../src/editor/studio.ts), [egenskaper](../src/ui/Inspector.tsx), [3D](../src/render/track.ts), miniatyr och språk. Deltypen ska överleva export och import. Lägg aldrig en egen vägg bara i renderaren.
- Prova en fri passage, en träff i full fart, ett skott över eller under delen och en markör på fel plats. Testa även en reproducerbar repris och datorspelarens vägval. [Testerna för portarna](../tests/objects.test.ts) använder vanliga slag.

### Bygg en ny miljö

Skapa en plats oberoende av hålens tävlingsordning. [Giza](../src/render/giza.ts) är ett exempel på ett separat landskap. [Soltemplet](../src/editor/scenes.ts) är en mall som råkar använda det.

1. Lägg till ett id i `studioPlaces` i [model.ts](../src/course/model.ts). Ange `studioLocations` på båda språken och en vinkel i `vistas` i [bildverktyget](../tools/postcard-lab.ts).
2. Skriv en `Designer` i en egen fil under `src/render`. Funktionen tar en kompilerad bana och detaljnivå, och lämnar en grupp och `update(time)`. Håll spelytor fria med hjälp av [clearance.ts](../src/render/clearance.ts). Återanvänd material, geometrigrupper och texturer. Animera med `time.wind`, `time.seconds` och `time.daylight` samt respektera `time.reduced`.
3. Registrera en dynamisk import, himmel, vatten och lokala material i [environments.ts](../src/render/environments.ts). Lägg till ett eget ljudlandskap i [soundscape.ts](../src/audio/soundscape.ts). Knyt inte nya platser till ordningen i `tourPlaces`.
4. Välj luftens detaljer för den nya platsen i [local.ts](../src/render/particles/local.ts). Ange färger och tre former för firandet i [festival.ts](../src/render/particles/festival.ts). Prova mottagningen av ett missat slag vid stranden. [shore.ts](../src/course/shore.ts) delar höjdprofilen med landskapet. [immersion.ts](../src/replay/immersion.ts) avgör om ett slag ska visas och höras som en träff i mark eller vatten.
5. Kör `npm run courses` och `ONLY=platsens_id npm run postcards`. Testa motljus, mörker, alla väder, båda skärmorienteringarna, flera kameror och många byten av miljö. Kontrollera att bilderna och ljuden för övriga platser fortfarande fungerar.

Använd [Kyoto](../src/render/kyoto.ts) som exempel på en tät skog. Där kan den cirklande kameran hamna inne i ett träd i stående läge. Gruppen `foreground` håller lövverket ur vägen i spelkameran och lämnar reflektionen och skuggan intakta. Låt marken vara kvar under bollen.

För berg finns tre delar att ändra var för sig. [massif.ts](../src/render/massif.ts) ger åsarna deras silhuetter. [mountains.ts](../src/render/surfaces/mountains.ts) placerar bland annat snö, mossa och skiktad sten på sluttningarna. Ändrar du höjdfältet i [generatorn](../tools/erosion.ts) kan du bygga om den lokala texturen med `npm run art:erosion`.

### Väder, ljus och små händelser under ett slag

Prova först en befintlig effekt i [Course Studio](GRAPHICS-1.3.md). På så sätt kan du jämföra två miljöer med samma bana, vind och boll. För en ny effekt går det att följa regnet från vädervalet till ringen på bryggan.

1. [Vädervalet](../src/course/weather.ts) ger miljön ett lokalt väder när banfilen utelämnar fältet. Ett uttryckligt val i Studio går före standardvärdet, även vid klar himmel. Ett nytt sparbart värde behöver språkfiler, importkontroll och schema.
2. [Weather](../src/render/weather.ts) bestämmer vilka partiklar som ska synas. [Höjdkartan](../src/render/particles/cover.ts) och [ytmaterialet](../src/render/surfaces/settling.ts) använder samma trianglar som bollen. Prova alltid en öppen yta, en backe och två banor över varandra.
3. [WebGPU](../src/render/particles/weather-gpu.ts) kör [rörelseberäkningen](../src/render/particles/kernel.ts) när enheten är tillgänglig. [WebGL](../src/render/particles/shading.ts) ritar partiklarna och kan själv räkna ut deras rörelse. Använd samma frö, vind och tid i båda fallen. Spelet måste kunna starta innan ett beräkningsresultat är klart. Vid en fördröjning hör `sampleGust` till den senast uppladdade partikelgruppen och `gust` till bilden som visas. Lägg till nya vädertyper i [jämförelsen](../tools/weather-parity.ts) och kör `npm run test:weather`. Kontrollera även den första synliga bilden när en partikel börjar om.
4. En kort effekt kan använda inspelad data direkt. [Vallningen](../src/render/particles/bank.ts) söker i slagets befintliga händelser och kontrollerar att det fanns en synlig sarg i rätt höjd vid träffen. [Stänk vid markkontakt](../src/render/particles/contact.ts) läser bollens bana vid 120 Hz. Båda använder samma [ritanrop](../src/render/particles/fragments.ts). Sök bakåt i reprisen för att kontrollera att effekten går att upprepa.
5. [Bildtidsmätaren](../src/render/intervals.ts) är skild från fysiken. Kontrollera även Låg, Av och Minskad rörelse. Använd [testerna för vallning](../tests/bank.test.ts) och [webbläsarproven](../tests/browser/particles.spec.ts) som utgångspunkt.

## 3. Kontrollera och lämna ett bidrag

```sh
npm run check
npx playwright install chromium webkit
npm run test:browser
```

För att skapa produktbilder behövs Playwright Chromium för `npm run previews` och `npm run postcards`. För den senare behövs också `cwebp` från libwebp. De färdiga bilderna finns redan i repot. En normal klon kräver bara Node.js och npm för att bygga. [Material och bildprompter](../art/materials/) hör till källan.

Typkontrollen bygger också [kärnan separat](../tsconfig.core.json) med ES och Worker-typer. [Modultestet](../tests/modules.test.ts) följer importerna. Fysik, regler, banmodell, redigeringsdata, datorns planering och övningsgreen ska kunna köras utan dokument, WebGL, React och sparlager. Nya beroenden där behöver kunna köras både i en worker och under Node. [Testkommandona för touren](../tests/fixtures/) hör hemma i testerna. Datorn planerar sina egna slag utifrån geometrin.

Skicka med ändrade källor, banfiler, schema, eventuella bilder, testresultat och ett exempel på hur ändringen används. Läs [bidragsguiden](../CONTRIBUTING.md) om licens och publicering.

[over-an]: https://caripson.github.io/NEXTGEN-PUTT/play/#course=1g.H4sIAAAAAAAAE7XWXY6bMBAA4KtU01dj4R8M-CrVPjjYJGgJjoxJmq5yjd6gJ9mLVZCkwMYh21Z5iYiE_c2Mx5O8QWndVnmQ0Kx3nfeAYG9cW9kGJEHQqK0BCe8_98Z9ef_VAIKNrU0L8tsbVBokEFNmuWJxRJIkj3jM0yjnlEZZoTUvTa610IDAmX112TUOblvYRle-sk0L8g12tSr6N16P1ltAoNWxrtYbDzLGSY6gOBa1AVmqujUIDlWjQRJMEwQro1zVrEGKDMG6a4clrM9qbbzy18SG3drh0XeuBAlfGcu5yAHByjptHEg4WKvhhGCnnJ-kvKtMYQggeB1c8MYAgu8gYwTH4fPH-VkdQMYnNF1Gx2Wtd2rI6WYt6QM-r-6T034DkuKUIqhNs-6_JThDcFB13YJMEbSdK88Fu4Q8JdlnyIjj5C9MQuYGH41C7QPliDim9AYgmGcjQLFgCDbmfNAEkxyBd9V2CNw25kNeyWiuuu3OuIuKs2wKE5wl5EaO-3SvVIzZSLlutTLugyXCVvQRE32N_o9KJ6Xsdn-cvhijk-FMhBssG5drU9hroAwnfB4oSS8bEIour0o4KG9cqeoaxpAZ5gzB1nZNPyZU5-2HiPMgyXHGpmKKJ6dw9aq2Nn5iURxnixaJw_kJzOmgRTHOxVmkw0AYSDYxa9usvarqGUsesOReWSmdJsmwyC9kJCZ13al6Oyup4MseDXsE54JMQYoTGqjr2lhtYHqZYkKWRXZXJGx-n0JgaVwD0zYXIl32-D2Pzzs1xhnnt2CtGn9jpg_M5L6Zzq8XSwJJhsyUP-gcETYpJukszxyz64CMmLjbOhRnyTKYBsGFTl1oVP7wYoTnzRP7NDxtntWmNDxvntmlNDxrntmkNDxulnr0H1uUU0VVkeqIc7WKeGJ0pFK2ilJeslJpkZWivJM-u_Qv7g_6_IuSfy795KbgL8OfOpDs9HL6Da4pmrsECwAA
