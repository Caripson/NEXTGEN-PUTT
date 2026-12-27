# Bygg vidare på NEXTGEN PUTT

Den kortaste vägen är att [öppna Course Studio](https://caripson.github.io/NEXTGEN-PUTT/play/?studio), välja en mall och exportera ett eget hål. Det behövs inget konto. Vill du skapa en ny typ av föremål, ett fysiskt hinder eller ett helt landskap är de separata delar av projektet.

[Bygguide](STUDIO.md) · [Banformat](COURSE_FORMAT.md) · [Fysik](PHYSICS.md) · [Köra och publicera](PUBLISHING.md) · [Contributing](../CONTRIBUTING.md)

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

Byt filnamnet till din egen export. En triangel är en varning och ett kryss betyder att kontrollen misslyckades. Med `--hole 2` väljer du det andra hålet i en spellista. Slag räknas från det valda hålets tee med samma villkor som i ett fristående provspel. Ange `--shot` en gång per försök och därefter riktning i grader medurs från −Z, kraft i intervallet (0, 1] och antalet steg om 1/120 sekund från att spelaren blev redo. Hämta kommandon och frö från ett genomfört provspel under **Kontroll → Exakta slag för holecheck**. Klistra in dem efter filnamnet. Värdena i sammanfattningen är avrundade. Utan slag kontrolleras filen och geometrin. Verktyget läser bara data. En verifiering i editorn kräver fortfarande ett genomfört lokalt provspel.

## 2. Följ en del från fil till spel

[Soltemplet](../public/examples/temple.ngputt.json) har både dekorativa pyramider och en spelbar pyramidport. De visar två sätt att bygga på samma bana.

| Vad du vill lägga till | Börja här | Vad som händer |
| --- | --- | --- |
| Ett nytt hål | [Studio](STUDIO.md) eller [mallar](../src/editor/scenes.ts) | [Importören](../src/course/format.ts) läser filen. [Geometrin](../src/course/geometry.ts) räknar ut spelytor, väggar, rörliga delar och fästpunkter. |
| En dekoration | [Föremål](../src/course/objects.ts) | Biblioteket får sökning, placering, pensel, höjd och bas. Modellen ritas med övrig dekor. |
| Ett fysiskt hinder | [Hindermått](../src/course/obstacles.ts) | Spelaren, datorn, bollbanan och testerna använder samma kollisioner. |
| En ny plats | [Miljöregister](../src/render/environments.ts) | Ett separat 3D-paket laddas när platsen öppnas. Tävlingsordningen styrs av en egen lista. |
| En vy, meny eller övning | [Gränssnitt](../src/ui/) och [välkomstsida](../src/welcome/) | Välkomstsidans [övningsgreen](../src/welcome/green.ts) kör bollmodellen utan att starta 3D-spelet eller skriva till en match. |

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
