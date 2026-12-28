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

Spara en kopia av resultatfilen om du vill jämföra. Nästa lyckade körning med egna banor ersätter filen. Originalen och tourens resultat lämnas orörda. Utan filnamn kör `npm run benchmark` hela världstouren och uppdaterar dess [resultat](AI_RESULTS.md). [Exempel med sju exporter och alla provslag](QA-1.1.md#alla-sex-nivåer-på-egna-hål).

### Lägg till ett spelbart hål på välkomstsidan

Ett enda filbidrag räcker. I [exempelgalleriet](https://caripson.github.io/NEXTGEN-PUTT/#bonus) är varje bild ett lokalt matchval och **Redigera** öppnar en egen kopia. Testa [Faraos vik](https://caripson.github.io/NEXTGEN-PUTT/play/?match=faraos-vik) eller [bygg om hålet](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=faraos-vik). Båda använder [samma fil](examples/faraos-vik.ngputt.json).

1. Provspela ett eget hål till koppen och välj **Exportera**. Välj ett hål åt gången. Spara filen i [docs/examples/](examples/) som exempelvis `min-bana.ngputt.json`. Välj ett ledigt namn med små bokstäver a–z, siffror och ett bindestreck mellan ord. Delen före `.ngputt.json` får vara högst 64 tecken. Inuti filen kan banan heta exempelvis *Över ån*.
2. Starta om `npm run dev` eller bygg med `npm run build`. [Filkontrollen](../tools/showcase.ts) använder projektets importör och validerar geometrin. Den stoppar ogiltiga filer, spellistor och namn som krockar med platser eller inbyggda mallar. Världstouren påverkas inte.
3. Öppna `/#bonus` på din lokala server. Matchen finns nu på `/play/?match=min-bana` och editorn på `/play/?studio=min-bana`. Vid publicering under en projektmapp lägger du till prefixet framför dessa sökvägar. En direktlänk kan bara välja bland filer som ingick i bygget.
4. Till en början visas en flagga. För en egen bild installerar du [verktygen för förhandsbilder](PUBLISHING.md#from-a-clean-checkout), kör `ONLY=bonus-min-bana npm run postcards` i ett skal som stöder den syntaxen och bygger om. Verktyget läser din export och renderar den i 3D. Lägg med `src/welcome/pictures/bonus-min-bana.webp` i bidraget och ta en ny bild om banan ändras.
5. Kör `npm run check`. Bifoga gärna de provade slagkommandona i ändringsförslaget. Geometrikontrollen kan hitta en felplacerad kopp. Den kan inte avgöra om en spelare klarar ett svårt hopp.

Så här såg det ut i en testklon när jag lade till ett femte hål med namnet *Över ån*. Jämför [filen ensam](screens/1.1/example-flag.jpg), [filen med den genererade bilden](screens/1.1/example-card.jpg) och [hålet från spelarens perspektiv](screens/1.1/example-play.jpg).

Detta flöde gäller bidrag i en klon av koden. När du spelar på GitHub Pages förblir dina egna hål lokala tills du själv väljer att dela exporten. En export blir aldrig publicerad genom att du trycker på **Spara** eller **Provspela**.

### Utöka byggaren

En ny ritfunktion kan bygga på befintliga delar. [Frihand](../src/editor/freehand.ts) omvandlar pekrörelsen till punkter. [Banritaren](../src/editor/route.ts) räknar ut tangentpunkter, höjder och radier. [Utkastet](../src/editor/draft.ts) sparar hela ändringen i ett ångringssteg. [Återläsningen](../src/editor/recover.ts) hittar kurvorna i vanliga banfiler så att en importerad sträcka går att ändra igen.

- Lägg geometrin i en fristående funktion som tar in vanliga TypeScript-värden. Ta med filen i [tsconfig.core.json](../tsconfig.core.json). Prova både ett giltigt bygge och ett avbrutet försök som lämnar utkastet orört.
- Registrera verktyget i [kommandolistan](../src/ui/commands.ts). Håll pekgest och förhandsvisning i [Studio](../src/editor/studio.ts) och [ritstödet](../src/editor/guides.ts). Lägg knappar och texter i React respektive språkfilerna.
- Testa import, låsta lager, markering, ångra och gör om. [Snabbbygge](../src/editor/quickBuild.ts) och [den guidade byggaren](../src/editor/lesson.ts) använder samma byggdelar och kan återanvända funktionen. Kör `npm run test:builder` efter ändringar i de verktygen.
- [Hindrens rörelser](../src/course/kinematics.ts) delar lägen och hastigheter med simuleringen. [Slagkartan](../src/editor/spread.ts) provar spelkommandon genom [analysarbetaren](../src/editor/study-worker.ts). [Delningslänkar](../src/storage/link.ts) läser om den slutliga banfilen genom samma importör som filväljaren.

## 2. Följ en del från fil till spel

På [välkomstsidan](https://caripson.github.io/NEXTGEN-PUTT/#develop) kan du välja **Ett nytt hål**, **Ett miljöföremål**, **Ett spelbart hinder** eller **En ny miljö**. Varje val länkar till fem av projektets filer med ett kort råd om var du kan börja. Om du vill börja med en viss del kan du också öppna [delbiblioteket](https://caripson.github.io/NEXTGEN-PUTT/#studio), välja den och trycka på **Visa koden**. [Se en bild av guiden för spelbara hinder](screens/1.1/develop.jpg).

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

Här är ett exempel på en pollare i trä med mässingskrage. Välj ett permanent id som är unikt bland både bandelar och dekor.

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

4. Kör `npm run courses` för det utökade schemat och `npm run previews` för bibliotekets bilder. Välj **Detaljer** och prova placering, pensel, spegling, ångra och filrundtur. [Katalogtestet](../tests/objects.test.ts) granskar båda språkfilerna, miniatyrerna, sökningen och importen.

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
4. Kör `npm run courses` och `ONLY=platsens_id npm run postcards`. Testa motljus, mörker, alla väder, båda skärmorienteringarna, flera kameror och många byten av miljö. Kontrollera att bilderna och ljuden för övriga platser fortfarande fungerar.

## 3. Kontrollera och lämna ett bidrag

```sh
npm run check
npx playwright install chromium webkit
npm run test:browser
```

För att skapa produktbilder behövs Playwright Chromium för `npm run previews` och `npm run postcards`. För den senare behövs också `cwebp` från libwebp. De färdiga bilderna finns redan i repot. En normal klon kräver bara Node.js och npm för att bygga. [Material och bildprompter](../art/materials/) hör till källan.

Typkontrollen bygger också [kärnan separat](../tsconfig.core.json) med ES och Worker-typer. [Modultestet](../tests/modules.test.ts) följer importerna. Fysik, regler, banmodell, redigeringsdata, datorns planering och övningsgreen ska kunna köras utan dokument, WebGL, React och sparlager. Nya beroenden där behöver kunna köras både i en worker och under Node. [Testkommandona för touren](../tests/fixtures/) hör hemma i testerna. Datorn planerar sina egna slag utifrån geometrin.

Skicka med ändrade källor, banfiler, schema, eventuella bilder, testresultat och ett exempel på hur ändringen används. Läs [bidragsguiden](../CONTRIBUTING.md) om licens och publicering.
