# NEXTGEN PUTT 1.3 · Mätningar och spelprov

[Spela 18 hål](https://caripson.github.io/NEXTGEN-PUTT/play/?tour=grand-tour) · [Guide till Expedition](EXPEDITION.md) · [Testkommandon](PUBLISHING.md) · [Protokollet för 1.2](QA-1.2.md)

## 18 hål på ett scorekort

[En tangentbordsrunda i WebKit](measurements/1.3/grand-tour.json) slutade på **39 slag på 18 hål**, par 72. Alla bollar gick i. Fönstret var 960 × 640 CSS-pixlar. [Testspelaren](../tools/expedition-tour.ts) läste ställningen, valde slag med [en separat testhjälp](../tools/keyboard-caddie.ts) och använde tangentbordet i spelet. Resultatet visar att en hel runda går att spela med tangentbord. Svårighetsgraden för en människa behöver bedömas separat.

[![Rundans sista nio hål och totalsumma](screens/1.3/grand-score.jpg)](measurements/1.3/grand-tour.json)

[Återspelningstestet](../tests/keyboard-tour.test.ts) läser om den ordnade rundan från [samma fil som spelaren kan importera](../public/examples/grand-tour.ngputt.json). Slag 36 i originalinspelningen stannade mitt i kryssrotorns rörelse i Rio. Det ledde till den nya regeln om fri dropp. De första 36 tangentbordsslagen är oförändrade. För de tre sista används [nya slag från det fria läget](../tests/fixtures/rio-drop.json) med 0,05° vinkelsteg och 0,1 procentenhets kraftsteg. Jämförelsen i Node omfattar fysiskt stopp, nästa bolläge, rotationer, händelser och poäng vid 30, 60 och 120 bildrutor per sekund. I 30-provet avbryts varje slag, sparfilen går genom JSON och validering och det accepterade slaget körs om från start. Försök att räkna samma slag två gånger avvisas.

De nio första hålen har [egna slagsekvenser](../tests/fixtures/tour.json), inklusive hoppet och den längre vägen i Krabi. De nio nya har [elva rutter](../tests/fixtures/expedition.json), bland dem båda vägarna i Waitomo och Tokyo. [Expeditionstestet](../tests/expedition.test.ts) kontrollerar bland annat att de alternativa vägarna verkligen passerar sina avsedda delar. Inga av dessa filer läses av spelets datorer.

## Svårighetsgrad

Alla 3 240 försök kördes om med regeln om fri dropp vid rörliga hinder. Inget försök krävde teknisk återställning. Tabellen visar medelantal slag och andel avslut i koppen före eller på åttonde slaget. Varje kolumn bygger på 270 spelade hål per nivå. Samma 30 matchfrön och samma gräns på åtta slag används för varje hål. Den första nian har par 27 och den andra par 45. Se [Världstour](AI_RESULTS.md) och [Expedition](EXPEDITION_RESULTS.md) för alla sex nivåer per hål, frön och testmetod. Datorerna har en tidsgräns i spelet. I jämförelsen får varje nivå använda hela sitt antal försök.

| Nivå | Världstour | Expedition |
| --- | ---: | ---: |
| Rookie | 3,16 · 98,1 % | 7,46 · 37,8 % |
| Casual | 2,29 · 99,6 % | 5,99 · 74,8 % |
| Club | 2,00 · 100 % | 5,02 · 95,6 % |
| Pro | 1,73 · 100 % | 4,14 · 99,6 % |
| Expert | 1,51 · 100 % | 3,66 · 99,6 % |
| Master | 1,23 · 100 % | 3,24 · 100 % |

Över alla 18 hål klarade Rookie 367 av 540 försök med ett snitt på 5,31 slag och Master 540 av 540 med ett snitt på 2,24. I Rio hade Rookie 7,73 och Casual 7,67 slag i snitt. De klarade 6 respektive 7 av de 30 försöken. Att båda ofta når åttagränsen döljer hur långt de tar sig. Club klarade 26 av 30 och Master 30 av 30 i samma försök.

## Sikta och släppa

- En diagonal med 62 pixlar åt sidan och 45 bakåt ger ungefär 54° på skärmen. [Riktningstestet](../tests/browser/line.spec.ts) jämför draget med den projicerade riktningen och jämför den visade banvinkeln med sparfilen. Vinkeln på banan kan skilja sig från skärmvinkeln när kameran står lågt. [Inmatningen](../src/input/pull.ts) räknar med perspektiv och lutning.
- I [pendelläget](../src/input/pendulum.ts) tar ett varv 2,2 sekunder. Mittfältet ger cirka 134 ms per passage vid jämn bildtakt. Avvikelsen där är exakt noll. Vid fullt utslag är gränsen ±8° för ett slag med full kraft. Fas och styrka fryser vid släpp. Ett avbrutet drag återställer båda. Vanliga drag använder ingen pendel.
- [Spårtestet](../tests/flight.test.ts) följer en vallning och jämför rörelsen med en inspelning som läses bakifrån. Spåret är högst 2,25 m långt och bleknar på cirka 0,36 sekunder. Ljusfontänen kräver ett registrerat fall i koppen. Båda använder enbart visuell information. Spelreglerna och inspelade slag förblir desamma.

## Ljud och inställningar

[Musikprotokollet](../art/audio/) innehåller längd, nivå och källa för varje miljö och menytemat. WebKit 26.0 och Chromium 141 körde vardera 42 ljudprov vid 48 kHz med Web Audio. För att prova högtalare, hörlurar, tyst läge och avbrott vid samtal behövs fysiska enheter.

Webbläsarproven täcker [lagringsval](../tests/browser/privacy.spec.ts), [kakan för introt](../tests/browser/intro-cookie.spec.ts) och [den frivilliga gåvan](../tests/browser/support.spec.ts). Betalningsprovet granskar adress, mottagare, belopp och valuta innan sidan lämnas. Ingen betalning gjordes. Mottagarkontots status är inte verifierad.


## När turen kommer tillbaka

Det går att återskapa båda felen [på samma U-bana](../tests/browser/returns.spec.ts). Alva slår och lämnar över till Johan. Matchen laddas om under nästa överlämning. Alva ser den fortsatta banan, trots att hålet är bakom henne. En putt med 1 % kraft rullar mindre än 9 mm. Det andra bolläget ligger kvar och ställningen är två slag mot ett.

[![Riktningen 1,31° efter återgång till den fria bollen i WebKit](screens/1.3/return-to-spinner.jpg)](screens/1.3/return-to-spinner.jpg)

- [Kameran](../src/input/stance.ts) använder bansträckan på bollens våning. Den följer anslutande delar även när de har monterats baklänges. I en snäv kurva tittar den upp till 38° in i svängen. Vid ett hopp följer den avstampet. På en öppen green visas koppen. Se [riktningsfallen](../tests/stance.test.ts).
- [2 800 simulerade slag](../tests/relief.test.ts) fördelades över två sorters rotor, båda rotationsriktningarna, 50 starttider och 14 kraftnivåer. Efter varje stopp låg nästa spelbara position utanför svepet. Under själva slaget kan armen fortfarande träffa bollen. En boll på bron ovanför får ligga kvar.
- Slag tre i Rio i den äldre inspelningen stannade cirka 55 cm från kryssrotorns mitt. Den nya positionen ligger cirka 1,54 m från mitten längs samma slag. De två lägena har olika syften. Reprisen återger det faktiska stoppet och rundan sparar läget för nästa slag. Se [regeln om fri dropp](PHYSICS.md#free-relief-from-moving-obstacles).

## Skärm och uppspelning

[First Flight](../art/premiere/) har 240 bildrutor vid 25 bilder/s. Filmen är 9,6 sekunder lång. Liggande format finns i 720p, 1080p, 1440p och 2160p. Stående format har egen komposition i 720p och 1080p. 4K-filerna i 3840 × 2160 är 13 228 631 byte för MP4 med AAC och 10 045 360 byte för WebM med Opus. [Urvalet](../src/premiere/renditions.ts) tar hänsyn till skärmyta, pixeltäthet och tillgänglig anslutningsinformation. Spelaren kan även välja en viss upplösning i eftertexterna.

[![First Flight i liggande format](screens/1.3/first-flight.jpg)](../art/premiere/)

WebKit och Chromium visade den svenska och engelska menyn vid 26 skärmstorlekar med och utan sparad runda. I de 208 fallen fick knapptexterna plats på en rad. En separat kontroll under utvecklingen gick igenom 2 024 layoutfall i WebKit med 109 296 kamerapositioner för de 18 banorna och tre vyerna. De mätningarna är gjorda med direktdrag och kraftreglage. [Pendeltestet](../tests/browser/precision.spec.ts) jämför ett centralt och ett sent släpp med det sparade kommandot.

### Prestandamål och avgränsning

Målen för spelet är 60 bilder/s på en modern dator och 30 bilder/s på iPhone och iPad. Motsvarande tidsbudgetar är 16,7 och 33,3 ms per bild. 25 bilder/s avser filmens kodning. Det finns ingen ny mätserie för spelets bildtid eller tappade 4K-bildrutor i 1.3. De [äldre mätningarna](QA-1.2.md) gäller den tidigare versionen.

WebKit på macOS, webbläsarkörningar på Linux och simulerade skärmstorlekar täcker delar av arbetet. Fysisk iPhone och iPad återstår för bedömning av laddning över mobilnät, bildtid, värme, högtalare, flerfingersgester och start från hemskärmen i båda orienteringarna. På dator finns valfri fullskärm via knappen eller Alt + Enter.

## Distribution

Den [första publiceringen av 1.3](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52559623718) gick via en ren installation i Ubuntu. 313 automatiska kontroller i Node och 13 spel- och byggflöden i Chromium gick igenom. När GitHub Pages visade den nya versionen jämförde [distributionsverktyget](../tools/deployment.ts) alla 377 filer, totalt 111 866 525 byte, med den lokala produktionskatalogen. Inga filer skilde sig. Den summan omfattar alla filmversioner, banor och musikstycken. Spelet hämtar materialet efter behov.

I nästa steg fick välkomstsidan två alternativa bildlänkar. Webbläsaren kan börja hämta rätt utslagsbild i Krabi innan gränssnittet laddat. Stående skärmar upp till 720 CSS-pixlar använder den mindre filen på 137 700 byte. Övriga använder den liggande bilden på 357 720 byte. Spelets direkta ingång under `/play/` behöver ingen av dessa bilder.

Räckvidden för varje hinder beräknas nu när banan byggs. På banor med fyra eller fler rörliga delar sorteras hindren även i rutor om 1,5 m. [Jämförelsen](../tests/relief.test.ts) använder samma bana med åtta hinder med och utan rutindelning. Den jämför 705 lägen vid fyra olika säkerhetsavstånd samt 72 hela slag. Efter en kontakt som flyttar bollen fortsätter beräkningen i den ordning som står i banfilen.

De två ZIP-filerna i [utgåvan](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.3.0) är avsedda för `/` respektive `/NEXTGEN-PUTT/`. Se [publiceringsguiden](PUBLISHING.md) för kontroll av filerna och instruktioner för den som vill bygga själv.
