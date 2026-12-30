# NEXTGEN PUTT 1.3 · Mätningar och spelprov

[Spela 18 hål](https://caripson.github.io/NEXTGEN-PUTT/play/?tour=grand-tour) · [Guide till Expedition](EXPEDITION.md) · [Testkommandon](PUBLISHING.md) · [Protokollet för 1.2](QA-1.2.md)

| Vad vill du kontrollera? | Prov och resultat |
| --- | --- |
| Slag och poäng | [18 hål](#18-hål-på-ett-scorekort) · [Valfritt starthål](#välj-starthål) · [Datornivåer](#svårighetsgrad) · [Snabbspel](#snabbspel-från-krabi-tillbaka-till-krabi) · [Turbyte](#när-turen-kommer-tillbaka) |
| Ljud och bild | [Musik och vind](#vind-och-musik-på-18-platser) · [Introfilm](#skärm-och-uppspelning) · [Menyn i motljus](#menyn-i-motljus) · [Sand och vatten](#sand-vatten-och-kameran-vid-kanten) · [Bergen](#form-och-belysning-i-landskapet) · [Firandet](#lokala-partiklar-och-firande) |
| Prestanda | [iMac](#bildtid-på-imac) · [Uppmätta bildtider](#slutprov-med-de-nya-miljöerna) · [Course Studio](#när-koppen-flyttas-i-course-studio) · [Banbyte](#vad-ligger-kvar-efter-ett-banbyte) · [WebGPU och drivrutiner](#webgpu-på-grafikkort-och-i-webbläsare) |
| Utgåvan | [Bygge och publicering](#distribution) · [Sparfiler från äldre versioner](#sparfiler-från-version-10-11-och-12) |

## 18 hål på ett scorekort

### Ny runda från GitHub Pages

[Alla 18 hål på den publicerade versionen](measurements/1.3/final-score.json) gick i på **46 slag inklusive två pliktslag**, 11 på första nian och 35 på andra. WebKit 26 på iMac öppnade [Alla 18](https://caripson.github.io/NEXTGEN-PUTT/play/?tour=grand-tour) i spelbygget `98ee8db1cfba1f70`. Fönstret var 960 × 640 CSS-pixlar. [Testspelaren](../tools/expedition-tour.ts) använde tangentbord, stängde av ljud och historik och lät spelet byta bana. Inga konsolfel eller fel vid hämtningen registrerades.

I Tokyo och Rio missade bollen banan. [Omspelningsprovet](../tests/keyboard-tour.test.ts) återgav de 44 kommandona med avbrott och omladdning under varje slag vid 30, 60 och 120 bilder/s. Varje miss återställde hela bolläget och gav precis ett pliktslag. Slutlägen, händelser och poäng stämde med ett oavbrutet förlopp.

[![Avslutade 18 hål på Pages. Totalt 46 slag, 26 under par.](screens/1.3/final-score.jpg)](measurements/1.3/final-score.json)

### Tidigare runda med fri dropp

[En hel runda från Pages](measurements/1.3/live-tour.json) i WebKit 26.0 på iMac gav 47 slag, 12 på första nian. Alla 18 bollar gick i koppen. Detta var spelbygget `425f1d6a6cd81c2c` i 960 × 640, efter ändringen för fri dropp. Testet valde och slog med tangentbord. Ljudet och sparandet mellan besök var avstängda. På Sun Vault fick bollen en [fri dropp vid hindret](screens/1.3/free-drop.jpg). På Sugarloaf fick spelaren plikt för ett slag i vattnet. [Testet i Node](../tests/keyboard-tour.test.ts) kontrollerar även den sparade serien efter omladdning.

[![Matchens resultat i webbläsaren](screens/1.3/live-score.jpg)](measurements/1.3/live-tour.json)

### Välj starthål

[På Pages](https://caripson.github.io/NEXTGEN-PUTT/play/?expedition) valde provet hål 16 i 1 440 × 900 och 390 × 844 i WebKit. Det jämförde namnet i [förhandsvisningen](screens/1.3/choose-16.jpg), siffran på [första utslaget](screens/1.3/tee-16.jpg) och ordningen i den sparade matchen. Välkomstsidan öppnades också i 844 × 390 och 1 024 × 768. Provet hittade inga fel i konsolen, anrop utanför spelets domän eller vågrät rullning. Alla vyer hämtade version `98ee8db1cfba1f70`.

[Enhetsproven](../tests/expedition.test.ts) kontrollerar alla 36 startval i de tre turerna. Det [riktade webbläsarprovet](../tests/browser/expedition.spec.ts) valde Cenote Dive. Det kontrollerade första banan, ordningen 16–18 och 10–15, siffran på skärmen och att rundan fortfarande låg rätt efter omladdning. Ett andra prov växlar mellan Alla 18 och de svåra nio i en lokal match med utvalt starthål. Alla fyra flöden i filen och [inställningarna](../tests/browser/settings.spec.ts) gick igenom i WebKit på den lokala Pages-versionen.

### Så kontrollerades slag och återställning

[Den första tangentbordsrundan i WebKit](measurements/1.3/grand-tour.json) slutade på **39 slag på 18 hål**, par 72. Alla bollar gick i. Fönstret var 960 × 640 CSS-pixlar. [Testspelaren](../tools/expedition-tour.ts) läste ställningen, valde slag med [en separat testhjälp](../tools/keyboard-caddie.ts) och använde tangentbordet i spelet. Resultatet visar att en hel runda går att spela med tangentbord. Svårighetsgraden för en människa behöver bedömas separat.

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
- [Spårtestet](../tests/flight.test.ts) följer en vallning och jämför rörelsen med en inspelning som läses bakifrån. Spåret är högst 1,84 m långt och bleknar på cirka 0,36 sekunder. De små ljuspunkterna följer bollens verkliga väg även i reprisen.
- [Avslutningstestet](../tests/finish.test.ts) kontrollerar att bollen försvinner under vattenytan vid ett missat hopp. Det jämför även en grund damm på banan med ett lodrätt fall. Ringarna i vattnet påverkar varken poäng eller nästa slagposition.
- Efter ett registrerat fall i koppen visas tre fyrverkerier under 2,56 sekunder. Kameran svänger 54° i öppen terräng. Under tak krymper utsnittet för att hålla koppen synlig. **Enter** hoppar över firandet.

### Snabbspel från Krabi tillbaka till Krabi

I [tolv slag med mus](measurements/1.3/mouse-tour.json) gick alla nio bollar i. Spelaren lät reprisen och nedräkningen gå klart varje gång. Det blev nio automatiska byten, med ett nytt slagläge och noll räknade slag på varje nytt hål. Provet körde rotbygget `294e52c1586fd983` i WebKit 26 på iMac med 390 × 844 CSS-pixlar, DPR 2, svenska, avstängt ljud och avstängd historik.

[Testspelaren](../tools/quick-tour.ts) använde Master för att välja ett slag. Först riktade den in kameran några grader vid sidan av målet. Sedan drog den i bollen, höll kvar styrkan och ändrade vinkeln 2,65–2,97° innan den släppte. Som mest skilde sig den visade vinkeln från det bokförda slaget med 0,0049° och den visade kraften med 0,049 procentenheter. Skillnaderna ryms inom avrundningen i siktet. En tidigare mätning startade under kamerans vridning och fick en kortare sidokorrigering. Nu inväntar provet en upprätt siktlinje före draget.

## Ljud och inställningar

[Musikprotokollet](../art/audio/) innehåller längd, nivå och källa för varje miljö och menytemat. WebKit 26.0 och Chromium 141 körde vardera [43 ljudprov](../tools/audio.ts) med Web Audio vid 48 kHz. Protokoll finns för [WebKit](measurements/1.3/audio-webkit.json) och [Chromium](measurements/1.3/audio-chromium.json). Högtalare, hörlurar, tyst läge och avbrott vid samtal återstår att prova på fysiska telefoner och surfplattor.

### Vind och musik på 18 platser

[Mixprovet](../tools/balance-lab.ts) använder originalhålens väder, frö 2026 och standardreglagen. För varje bana renderade WebKit 26.0 tolv sekunder av spelets ljud vid 44,1 kHz. Fyra stereopar fångade musik, miljö, effekter och utgående ljud separat. Tabellen visar musikens RMS-nivå minus miljöns RMS-nivå i dB. Positiva tal betyder att musiken låg högre i just det avsnittet. Mätningen avser signalen i spelet. Hörsel, högtalare och andra delar av låtarna kan ge en annan upplevelse.

| Hål | Grundvind | Under slaget före | Under slaget efter | I vila efter |
| --- | ---: | ---: | ---: | ---: |
| Vík | 9,6 m/s | −5,15 | +10,92 | +8,97 |
| Wadi Rum | 3,5 m/s | −6,30 | +7,74 | +4,55 |
| Waitomo | 5,8 m/s | −5,70 | +4,95 | +9,79 |
| Tokyo | 7,8 m/s | −5,92 | +6,88 | +11,10 |
| Rio | 7,85 m/s | −4,33 | +6,74 | +12,49 |

Vila avser 1,5–4 sekunder och slaget 4,5–7,5 sekunder med laddning följd av rullning. Det minsta försprånget i de 18 nya proven blev **4,23 dB i vila** i Bagan och **4,95 dB under slaget** i Waitomo. Högsta samplingsvärdet i de färdiga mixarna var −8,90 dBFS. [Före ändringen](measurements/1.3/mix-before.json) · [Efter ändringen](measurements/1.3/mix.json). [Samma prov i Chromium 141](measurements/1.3/mix-chromium.json) gav högst 0,01 dB skillnad i tabellens avrundade mått. Det kördes med grafikprocessorn avstängd.

Samtliga 18 ljudprov startade ett publikjubel, tre fyrverkerismällar och ett sprakande efterljud. [Med jublet avstängt i Krabi](measurements/1.3/no-cheer.json) hämtades ingen publikfil. De andra fyra ljuden spelades fortfarande. För att göra om provet, kör `npm run test:mix` och sedan `MAPS=krabi CHEER=0 OUTPUT=.artifacts/no-cheer npm run test:mix`.

Webbläsarproven täcker [lagringsval](../tests/browser/privacy.spec.ts), [kakan för introt](../tests/browser/intro-cookie.spec.ts) och [den frivilliga gåvan](../tests/browser/support.spec.ts). Betalningsprovet granskar adress, mottagare, belopp och valuta innan sidan lämnas. Ingen betalning gjordes. Mottagarkontots status är inte verifierad.


## När turen kommer tillbaka

Det går att återskapa båda felen [på samma U-bana](../tests/browser/returns.spec.ts). Alva slår och lämnar över till Johan. Matchen laddas om under nästa överlämning. Alva ser den fortsatta banan, trots att hålet är bakom henne. En putt med 1 % kraft rullar mindre än 9 mm. Det andra bolläget ligger kvar och ställningen är två slag mot ett.

[![Riktningen 1,31° efter återgång till den fria bollen i WebKit](screens/1.3/return-to-spinner.jpg)](screens/1.3/return-to-spinner.jpg)

- [Kameran](../src/input/stance.ts) använder bansträckan på bollens våning. Den följer anslutande delar även när de har monterats baklänges. I en snäv kurva tittar den upp till 38° in i svängen. Vid ett hopp följer den avstampet. På en öppen green visas koppen. Se [riktningsfallen](../tests/stance.test.ts).
- [2 800 simulerade slag](../tests/relief.test.ts) fördelades över två sorters rotor, båda rotationsriktningarna, 50 starttider och 14 kraftnivåer. Efter varje stopp låg nästa spelbara position utanför svepet. Under själva slaget kan armen fortfarande träffa bollen. En boll på bron ovanför får ligga kvar.
- Slag tre i Rio i den äldre inspelningen stannade cirka 55 cm från kryssrotorns mitt. Den nya positionen ligger cirka 1,54 m från mitten längs samma slag. De två lägena har olika syften. Reprisen återger det faktiska stoppet och rundan sparar läget för nästa slag. Se [regeln om fri dropp](PHYSICS.md#free-relief-from-moving-obstacles).

## Skärm och uppspelning

[First Flight](../art/premiere/) har 240 bildrutor vid 25 bilder/s. Filmen är 9,6 sekunder lång. Liggande format finns i 720p, 1080p, 1440p och 2160p. Stående format har egen komposition i 720p och 1080p. 4K-filerna i 3840 × 2160 är 13 228 631 byte för MP4 med AAC och 10 045 360 byte för WebM med Opus. [Urvalet](../src/premiere/renditions.ts) tar hänsyn till skärmyta, pixeltäthet och tillgänglig anslutningsinformation. Spelaren kan även välja en viss upplösning i eftertexterna.

[Avkodningsprovet](measurements/1.3/film.json) läste samtliga 2 880 bilder i tolv lokala filer. Det kontrollerade upplösning, speltid, bildfrekvens, ljud- och videoformat samt varje fils kontrollsumma. Samma filer finns i båda ZIP-arkiven.

De fyra [svenska lektionerna](WORKSHOP.md) hör till GitHub-utgåvan. [Filkontrollen](measurements/1.3/lessons.json) bekräftade både MP4 med AAC och WebM med Opus i 1 280 × 720, 30 bilder/s. De fyra WebVTT-filerna innehöll 31 texter utan överlapp. Sluttiden för den sista texten låg inom 0,01 sekunder från filmens längd i samtliga åtta fall.

[![First Flight i liggande format](screens/1.3/first-flight.jpg)](../art/premiere/)

WebKit och Chromium visade den svenska och engelska menyn vid 26 skärmstorlekar med och utan sparad runda. I de 208 fallen fick knapptexterna plats på en rad. En separat kontroll under utvecklingen gick igenom 2 024 layoutfall i WebKit med 109 296 kamerapositioner för de 18 banorna och tre vyerna. De mätningarna är gjorda med direktdrag och kraftreglage. [Pendeltestet](../tests/browser/precision.spec.ts) jämför ett centralt och ett sent släpp med det sparade kommandot.

### Uppspelning av 4K-filerna

[Åtta uppspelningar](measurements/1.3/native-4k.json) i WebKit 26 på iMac använde lokala videofiler i 3 840 × 2 160, ett fönster på 960 × 540 och DPR 1. Ljudet var avstängt. Ingen spelscen kördes i det här provet. Alla uppspelningar nådde slutet. [Mätverktyget](../tools/screening.ts) följde när webbläsaren aviserade en bildruta med `requestVideoFrameCallback`. Det räknade intervall över 110 ms. Den redovisade gränsen för processorhastighet varierade mellan 75 och 88 %.

| Fil | Antal aviseringar i de fyra proven | Till start, ms | Längsta intervall över 110 ms |
| --- | --- | ---: | ---: |
| [4K MP4, första provet](measurements/1.3/play-wide-2160.mp4.json) | 150, 239, 239, 238 | 501–556 | 3 551 ms |
| [4K WebM, första provet](measurements/1.3/play-wide-2160.webm.json) | 239, 235, 201, 160 | 228–4 085 | 1 545 ms |

I de tre omproven av MP4 uppstod inga intervall över 110 ms. I det sista WebM-provet kördes också ett prov i Node. En [separat 1080p MP4](measurements/1.3/play-wide-1080.mp4.json) fick 230 aviseringar. Rapporterade räknare för tappade bilder i WebKit stämde dåligt med aviseringarna. Till exempel fick programmet 239 aviseringar samtidigt som räknaren angav 238 tappade av 240 bilder. Det går därför inte att fastställa hur många bildrutor som syntes på skärmen. Uppspelning i en vanlig Safari-flik på en 5K-skärm under samtidig laddning av spelet återstår att bedöma.

### Menyn i motljus

På en liggande skärm i 568 × 320 nådde den engelska texten **Course Studio** ut över den solbelysta bryggan. Vid sex av 368 provpunkter var den beräknade kontrasten lägre än gränsen 4,5. Toningen följer nu menybredden, även när valen ligger i två kolumner. Lägsta värdet för den här knappen gick från 4,34 till 10,18.

[WebKit-provet](../tools/contrast.ts) tar bort synlig text och dess skuggor och beräknar kontrast mellan textfärg och bakgrund i rektangeln för varje text. Det använder gränsen 3 för stor text och 4,5 i övrigt. I [600 vyer](measurements/1.3/menu.json) på 15 skärmstorlekar med svenska och engelska låg samtliga 3 235 500 provpunkter inom gränserna. Serien innehåller alla 18 omslag och huvudmenyn över både Krabi och helt vitt. En separat kontroll av menykomponenten över vitt med och utan sparad runda omfattade 104 vyer. Det här är stickprov på läsbarhet. De täcker inte alla ljuslägen i en rörlig scen eller hela tillgängligheten.

[![Liggande meny på en 568 pixlar bred skärm över bryggan i Krabi](screens/1.3/landscape-menu.jpg)](measurements/1.3/menu.json)

## Bildtid på iMac

**Mål** för spelet är 60 bilder/s på en modern dator och 30 bilder/s på iPhone och iPad. Motsvarande tidsbudgetar är 16,7 och 33,3 ms per bild. 25 bilder/s är filmens kodning. Provet ovan gäller själva filmen. I spelproven nedan mäts tidsintervall mellan anrop till spelets bildfunktion.

**Provplattform** var en iMac 17,1 med macOS 13.7.8, Intel Core i5-6500 3,2 GHz, 32 GB RAM och AMD Radeon R9 M390 med 2 GB. Playwright använde WebKit 26.0 på Macen, där WebGL rapporterade `Apple GPU`. I den webbläsaren användes WebGL även för vädret.

[Provet](../tools/performance.ts) öppnade en produktionsversion under `/NEXTGEN-PUTT/`, mätte huvudmenyn, valde Snabbspel och lade kraften på 79,8 %. Sedan följde det samma hopp över vattnet i Krabi. Tabellen avser bildintervallen från det att puttkontrollen försvinner tills den kommer tillbaka. Länkarna ger även data för meny och sikte. **n** räknar intervall mellan anrop av `requestAnimationFrame`. **P95** är den tid som 95 procent av intervallen höll sig inom. Fönstret mäts i CSS-pixlar och DPR anger skärmens pixeltäthet. 3D-bilden kan ha en annan storlek. En pil visar ändringen mellan slagets början och slut.

| Läge | Fönster · DPR | 3D-bild vid slaget | n | Bilder/s | Medel, ms | P95, ms | Max, ms | Över 34 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Hög 100 %](measurements/1.3/large-high.json) | 2560 × 1440 · 2 | 2764 × 1555 | 210 | 37,37 | 26,76 | 32 | 77 | 6 |
| [Hög 85 %](measurements/1.3/large-high-85.json) | 2560 × 1440 · 2 | 2350 × 1321 | 243 | 43,16 | 23,17 | 33 | 81 | 10 |
| [Hög 70 %](measurements/1.3/large-high-70.json) | 2560 × 1440 · 2 | 1935 × 1088 | 299 | 53,14 | 18,82 | 24 | 98 | 3 |
| [Hög 60 %](measurements/1.3/large-high-60.json) | 2560 × 1440 · 2 | 1658 × 933 | 310 | 55,09 | 18,15 | 28 | 75 | 8 |
| [Auto](measurements/1.3/large-auto.json) | 2560 × 1440 · 2 | 2178 × 1225 | 329 | 58,3 | 17,15 | 20 | 69 | 3 |
| [Låg](measurements/1.3/large-low.json) | 2560 × 1440 · 2 | 1600 × 900 | 336 | 59,56 | 16,79 | 21 | 57 | 1 |
| [Auto](measurements/1.3/desktop-auto.json) | 1280 × 720 · 1 | 1280 × 720 | 302 | 53,78 | 18,59 | 28 | 134 | 10 |
| [Hög](measurements/1.3/desktop-high.json) | 1280 × 720 · 1 | 1280 × 720 | 259 | 46,02 | 21,73 | 52 | 99 | 24 |
| [Auto](measurements/1.3/phone-emulated.json) | 390 × 844 · 3 | 538 × 1164 → 452 × 979 | 300 | 53,09 | 18,84 | 28 | 131 | 12 |
| [Auto](measurements/1.3/tablet-emulated.json) | 1180 × 820 · 2 | 1628 × 1131 | 309 | 54,56 | 18,33 | 27 | 133 | 11 |

**Tolkning.** För en stor skärm är Auto en bra startpunkt. På Hög gick medeltiden från 26,76 till 18,82 ms med reglaget på 70 %. Sänkningen påverkar den renderade spelytan. Texterna och introduktionsfilmen behåller sin upplösning. [Grafikguiden](GRAPHICS-1.3.md) visar hur du ställer in detta.

Varje rad är ett slag. De sex stora fönstren mättes med den första versionen av upplösningsreglaget. De sista fyra raderna mättes efter ändringen av automatisk nedväxling och skyddet för Radeon. Datorn arbetade med andra uppgifter samtidigt och macOS rapporterade en begränsning av CPU-hastigheten till 72–86 % i början och slutet av dessa prov. Enstaka långa bildintervall syns i alla lägen. Upprepa mätningen på din egen skärm med **Mät bildtid**. Se [publiceringsguiden](PUBLISHING.md) för parametrar till `npm run perf`.

I en [separat körning över alla 18 hål](measurements/1.3/tour-auto.json) spelade testet ett slag med 32 % kraft per bana i Auto med 1 280 × 720 och DPR 1. Vid sikte låg 1 620 intervall på 17,96 ms i medel, 55,68 bilder/s, P95 på 27 ms och max på 135 ms. Under slagen låg 2 849 intervall på 18,91 ms i medel, **52,89 bilder/s**, P95 på 31 ms och max på 208 ms. Av dem tog 123 längre än 34 ms. Lägst snitt under ett slag hade Kinderdijk med 44,28 bilder/s. Tider för att ladda banor ingår inte.

**Fysisk iPhone och iPad återstår.** De två sista fönstren är emulerade skärmstorlekar på samma iMac. På mobilen behöver vi prova laddning över mobilnät, bildtid, värme, högtalare, flerfingersgester och start från hemskärmen i båda orienteringarna. På dator finns valfri fullskärm via knappen eller Alt + Enter.

### Ett ryck vid byte av kvalitetsnivå

Den första serien över alla hål innehöll ett intervall på 1 999 ms när spelaren siktade på Sun Vault. I ett separat utvecklingsprov tvingades Auto att gå från Mellan till Låg med samma kameravinkel och scen. Bilden var 1 280 × 720 vid skalfaktor 0,78. Vi mätte från start av den aktuella bildrutan tills vi läst tillbaka en pixel från WebGL. I Sun Vault tog bytet 2 453 ms före ändringen och 38 ms efter. I Krabi var motsvarande tider 582 och 10 ms. Detta är enstaka kontrollerade byten.

Nu kan spelet sänka kostnaden för reflexer, skuggor och andra effekter direkt och behålla banan och dess material tills nästa hål laddas. [Webbläsarprovet](../tests/browser/particles.spec.ts) räknar nya grafikprogram vid belastning och kontrollerar att en sparad runda kan öppnas igen efter en simulerad förlust av WebGL.

En annan kontroll jämförde rörelseoskärpans bildmask från samma utslagslägen på 18 hål före och efter att osynliga objekt sorterats bort. I WebKit med Hög och 960 × 552 minskade antalet föremål som ritades i det extra passet från 128 till 81. Summan av maskpunkter med hastighet över 0,63 bildpunkter var 45 444 i båda körningarna. Det är en kontroll av täckning. Den mäter ingen tidsvinst.

Efter mätserien ändrades Auto i två avseenden. Först fick upplösningsreglaget ställa in storlek och pixeltäthet i ett anrop. Sedan infördes [ett fönster på 48 bildintervall](../src/render/intervals.ts) så att ett enstaka avbrott får begränsad betydelse. [Testerna](../tests/intervals.test.ts) matar in stabil 30 Hz, enstaka stopp, ojämna tider och sammanhängande överbelastning. En väntande ändring får ske efter avslutat slag och kamerarörelse. De äldre mätvärdena ovan visar hur spelet körde före dessa två justeringar.

### Bildtider efter justeringen av Auto

På samma Mac mättes version `1fae1f2eed36407b` i WebKit 26 med Auto, 100 % och 1 280 × 720, DPR 1. Det här var före ändringen av hur grafikprogram återanvänds. Medelvärdena gäller alla uppmätta intervall i varje grupp. Antalet bilder per sekund är 1 000 delat med medeltiden i ms.

| Prov | Intervall | Bilder/s | Medel, ms | P95, ms | Max, ms | Över 34 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Hopp i Krabi, 79,8 % kraft](measurements/1.3/adaptive-krabi.json) | 336 | 59,29 | 16,87 | 19 | 56 | 3 |
| [Sikte, 18 hål](measurements/1.3/adaptive-tour.json) | 1 620 | 55,39 | 18,05 | 27 | 158 | 44 |
| [Boll i rörelse, 18 hål](measurements/1.3/adaptive-tour.json) | 2 939 | 53,80 | 18,59 | 28 | 187 | 106 |
| [Boll i rörelse, ny körning av hål 10–18](measurements/1.3/adaptive-repeat.json) | 1 176 | 44,88 | 22,28 | 56 | 154 | 124 |

I rundorna användes ett slag med 32 % kraft per hål. Sun Vault nådde 35,37 och 35,31 bilder/s, Crown Keep 29,43 och 46,77. Datorn arbetade samtidigt med andra uppgifter. Hastigheten för ett enskilt hål kan variera påtagligt även när banan och kraften är desamma.

### Slutprov med de nya miljöerna

Spelbygget `3b40fb9b032560e9` startades via en statisk server under `/NEXTGEN-PUTT/`. WebKit 26.0 på samma iMac körde **Auto**, 100 % på reglaget, 1 280 × 720 CSS-pixlar och DPR 1. I det separata Krabiprovet gick processorn på 100 % av angiven hastighet vid provets slut. Vid den längre seriens slut rapporterade macOS en hastighetsgräns på 80 %. Inga andra lokala byggjobb kördes under mätningen. Värdena gäller intervall mellan bildrutorna i spelet. Menyer och tid för att växla bana ingår inte.

| Prov | Intervall | Bilder/s | Medel, ms | P95, ms | Max, ms | Över 34 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Krabi, sikte](measurements/1.3/final-krabi.json) | 180 | 59,98 | 16,67 | 18 | 19 | 0 |
| Krabi, hoppet | 337 | 59,88 | 16,70 | 18 | 43 | 1 |
| [Alla 18, sikte](measurements/1.3/final-tour.json) | 1 620 | 59,29 | 16,87 | 24 | 80 | 3 |
| Alla 18, slag med 32 % kraft | 3 197 | 59,12 | 16,91 | 24 | 42 | 4 |

Bland slagen hade Jade Hollow i Waitomo lägst snitt, 53,86 bilder/s. Därefter kom Cenote Dive med 55,25 och Crown Keep med 56,10. På alla tre låg P95 på 26–27 ms. Serien innehåller ett slag per hål. Ett enstaka långt intervall kan ha många orsaker. Det längsta vid sikte togs upp i Krabi och återkom inte i den separata mätningen. Resultatet visar en väg mot målet 60 bilder/s i den här fönsterstorleken. Det säger inget om hållbar bildfrekvens vid full 5K-upplösning eller på en fysisk telefon.

### När koppen flyttas i Course Studio

I ett [utvecklingsprov](measurements/1.3/programs.json) i WebKit med Mellan och 980 × 566 flyttades koppen i Krabi tio centimeter i sidled fram och tillbaka åtta gånger. Provet räknade anrop till `createProgram` och `deleteProgram`. Det tog tid från starten av ombyggnaden tills två bilder ritats och en bildpunkt lästs tillbaka från grafikkortet. Tiden för att sammanställa banfilen och hantera pekaren ingick inte.

| Prov | Nya program före → efter | Kvar efter sista bilden | Median före → efter, ms |
| --- | ---: | ---: | ---: |
| Åtta flyttar av koppen | 168 → 1 | 26 → 26 | 710,5 → 243 |
| Åtta byten mellan Sun Vault, Crown Keep, Krabi och Tylösand | 395 → 212 | 46 → 46 | 2 281,5 → 1 539,5 |

[Ändringen](../src/render/art.ts) frigör modeller och instansdata direkt och behåller den gamla uppsättningen material tills första bilden av den nya scenen ritats. Då hinner Three.js återanvända program som fortfarande behövs. [Testet i byggaren](../tests/browser/edges.spec.ts) räknar även program när spelaren ångrar och gör om en förlängning. Mediantiderna är observationer från de här körningarna. Den säkrare jämförelsen är antalet skapade program.

[Pixelprovet](../tools/compare.ts) jämförde versionerna `1fae1f2eed36407b` och `45d318c02f306fe3` från separata statiska servrar i WebKit. Med fryst tid på Hög jämfördes menyn och 18 förhandsvisningar, vardera 1 140 × 670. **Alla 14 512 200 bildpunkter matchade.** Det här gäller just dessa stillbilder. Kontroll av rörelse och tidsförlopp sker i andra prov.

### Vad ligger kvar efter ett banbyte?

[Resursprovet](../tools/resources.ts) räknade sju sorters WebGL-objekt före och efter banbyten i WebKit 26 på Ubuntu. Det besökte samtliga 18 förhandsvisningar fyra gånger per kvalitetsnivå i 960 × 600. Första varvet tillåter att gemensamma resurser laddas in. Varv tre och fyra jämförs med varv två på samma hål.

| Kvalitet och mätserie | Buffertar | Texturer | Grafikprogram | Skillnad per hål vid återbesök |
| --- | ---: | ---: | ---: | ---: |
| [Låg](measurements/1.3/webgl-low.json) | 164–541 | 19–24 | 27–56 | 0 |
| [Mellan](measurements/1.3/webgl-medium.json) | 183–630 | 24–29 | 39–83 | 0 |
| [Hög](measurements/1.3/webgl-high.json) | 187–635 | 24–30 | 39–89 | 0 |

Intervallen visar lägsta och högsta antal bland de 18 banorna på sista varvet. Vid ett [tidigare prov](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52619113472) växlade antalet program i Tokyo mellan 36 och 37. Rörliga föremål kunde hamna i olika lägen i bild. För att jämföra samma vy fick animationen samma tid vid varje mätning i [omprovet](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52644094917). Antalen stämde för alla sju typer, även för objekt som skapats på tidigare banor. Provet räknar anrop till WebGL. Det mäter varken grafikkortets totala minnesförbrukning eller minne som drivrutinen själv behåller.

### Om webbläsaren stannar mitt i en putt

Efter ändringen i byggaren mättes version `45d318c02f306fe3` i WebKit på samma iMac med 1 280 × 720, DPR 1 och 100 % 3D-upplösning. I de två rundorna med Auto och en med Låg användes 32 % kraft. Även de längsta avbrotten ingår. CPU-gränsen som macOS rapporterade vid start och slut av proven varierade mellan 66 och 86 %.

| Prov | Intervall | Bilder/s | Medel, ms | P95, ms | Max, ms | Över 34 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Hopp i Krabi, 79,8 % kraft, Auto](measurements/1.3/swap-krabi.json) | 317 | 56,04 | 17,85 | 23 | 123 | 5 |
| [Sikte, 18 hål, Auto](measurements/1.3/swap-tour.json) | 1 620 | 44,50 | 22,47 | 45 | 2 690 | 120 |
| [Slag, 18 hål, Auto](measurements/1.3/swap-tour.json) | 2 546 | 46,44 | 21,53 | 44 | 1 622 | 177 |
| [Slag, Kinderdijk och Wadi Rum tre gånger var, Auto](measurements/1.3/swap-watch.json) | 1 042 | 58,82 | 17,00 | 21 | 63 | 12 |
| [Slag, 18 hål, Auto igen](measurements/1.3/swap-repeat.json) | 2 847 | 52,21 | 19,15 | 34 | 179 | 137 |
| [Slag, 18 hål, Låg](measurements/1.3/swap-low.json) | 2 955 | 53,92 | 18,55 | 34 | 153 | 144 |

I första rundan kom ett uppehåll på 1 622 ms mitt i slaget i Kinderdijk. I Wadi Rum dröjde två bilder 700 respektive 2 690 ms under siktningen. Vi kunde inte upprepa de här stoppen i följande prov och vet inte vad som orsakade dem.

[Spelets klocka](../src/render/intervals.ts) behandlar numera ett enstaka avbrott på minst 250 ms efter åtta normala bilder som en paus. Högst två sådana bilder i följd kan få kortad speltid. Om datorn hela tiden ritar långsamt fortsätter slaget att gå framåt. Kvalitetsvalet och mätprotokollet utgår fortfarande från de observerade bildintervallen.

I [ett kontrollerat försök](../tests/browser/particles.spec.ts) vid simulerade 30 Hz i WebKit fördröjdes tidsstämpeln för första bilden efter ett slag i Krabi med 1 622 ms. Vid avläsningen fyra bilder senare hade avståndet till hålet minskat med **2,3 m före ändringen och 0,4 m efter**. Slaget hade 28 % kraft, startade 13,8 m från koppen och avslutades 10,3 m från den. Med den nya klockan öppnades det sparade läget med samma avstånd och ett slag efter omstart på Låg. [Kärnprovet](../tests/intervals.test.ts) jämför bollens läge bild för bild, registrerade händelser och kraft från mellanslag med och utan avbrott vid 30, 60 och 120 Hz.

## Ljus i dis och motljus

Ett [bildprov](measurements/1.3/shafts.json) i WebKit med Hög och 1 032 × 596 mätte färgen före menyerna på sex hål. Klocka, vindfrö och kameravinkel hölls stilla. I Krabi ändrades minst en färgkanal med åtta steg av 255 eller mer i 268 328 av 615 072 bildpunkter när ljusstrålarna slogs på. En upprepad bild med funktionen av hade noll sådana skillnader. På Lofoten i nattljus gav reglaget ingen skillnad alls, vilket stämmer med att solen ligger under horisonten.

### Rörelseoskärpa på föremål

I [ett närprov av kvarnen](measurements/1.3/shutter.json) stod bollen och kamerans fokus 4,8 m in på banan. En kopia av Kinderdijk fick 205 grader/s i stället för ordinarie 57 för att synliggöra effekten. Vi visade två bilder med 16,7 ms mellanrum och frös sedan tiden. [Se bildparet](GRAPHICS-1.3.md#jämför-samma-ögonblick).

WebKit med Hög visade 1 032 × 596 bildpunkter. Rörelseberäkningen använde en separat bild på 1 548 × 894. Under rörelse fanns värden för 64 947 punkter, varav 43 159 motsvarade mer än två bildpunkters förflyttning i rörelsebilden. Alla låg i övre delen av vyn vid kvarnen. Bollen och siktet låg utanför. Vid stillastående var antalet noll.

I ett tidigare prov vid utslagen på de 18 banorna filtrerade [synlighetskontrollen](../src/render/surfaces/exposure.ts) bort föremål utanför vyn eller med mycket liten rörelse. Antalet föremål som behövde ritas i det extra passet föll från 128 till 81. Antalet punkter i rörelsebilden över gränsen 0,63 var oförändrat per hål, totalt 45 444 punkter. Det är en jämförelse av två bilder per bana med samma kamera och klocka.

### Vallning och väder

[Proven av en vallning](../tests/bank.test.ts) använder vanliga slag i båda riktningarna. Vid en hård träff på öppen sarg jämförs varje snökorns läge, hastighet, storlek och genomskinlighet i spelet och i en spolad repris. Kontrollfallen omfattar en öppning, en högre spelyta, en täckande bro och en lätt kontakt. Det finns plats för högst tre samtidiga träffar med 16 partiklar vardera. Funktionen läser slagets händelser och ändrar aldrig simuleringen eller poängen.

### Sand, vatten och kameran vid kanten

Testbanan är en fyra meter bred raksträcka utan sarg. Ett slag med 52 % kraft rakt åt höger i Krabi spelades från exakt samma start med och utan sandö. Utan ön fick vi en vattenhändelse. Med ön fick vi en enda torr markträff. Slaget och plikten bokfördes likadant. Playwright i WebKit läste av både ljudhändelsen och texten på skärmen. Fem av de sex provslagen tog i sand och ett i vatten.

| Sandön i Krabi och stranden i Vík | Öppet vatten i Krabi och sand i Wadi Rum |
| --- | --- |
| [![Bollen ligger i sanden på den ritade ön](screens/1.3/island-sand.jpg)](screens/1.3/island-sand.jpg) | [![Vattnet slår ihop och ringarna breder ut sig](screens/1.3/island-sea.jpg)](screens/1.3/island-sea.jpg) |
| [![Mörk aska på Island](screens/1.3/island-lava.jpg)](screens/1.3/island-lava.jpg) | [![Röd sand i Wadi Rum](screens/1.3/canyon-sand.jpg)](screens/1.3/canyon-sand.jpg) |

I samma sex prov ingick en automatisk sandbank vid en palm, Tylösand, Wadi Rum och Vík. I första versionen hamnade kameran [under banan](screens/1.3/canyon-sand-before.jpg) och den närmaste kanten kunde skymma nedslaget. Nu går siktlinjen över kanten när bollen faller under den sista spelbara nivån. [Beräkningstestet](../tests/shore.test.ts) följer kameran genom fyra slagstyrkor i fyra miljöer med två skärmformat. Ett separat prov kontrollerar att ljusspåret slutar vid sanden även när simuleringen fortfarande räknar på det förlorade slaget.

### Form och belysning i landskapet

För att granska horisonten och stänk vid fallens fot placerades kameran i samma lägen före och efter ändringarna. WebKit ritade scenerna i hög kvalitet från utvecklingsservern. Kamerorna nedan ligger utanför den vanliga slagvyn. Klicka på en bild för att se den i full storlek. [Alla utslagsvyer](TOUR.md) och [Expedition](EXPEDITION.md) visar spelarnas vanliga startläge.

| Miljö | Före | Efter |
| --- | --- | --- |
| Cenote Dive | [![Cenote Dive före](screens/1.3/falls-before.jpg)](screens/1.3/falls-before.jpg) | [![Vattenstrålarna samlas i en bassäng](screens/1.3/falls.jpg)](screens/1.3/falls.jpg) |
| Lofoten | [![Lofoten före](screens/1.3/lofoten-before.jpg)](screens/1.3/lofoten-before.jpg) | [![Bergskammar med snö i fårorna](screens/1.3/lofoten.jpg)](screens/1.3/lofoten.jpg) |
| Bled | [![Bled före](screens/1.3/bled-before.jpg)](screens/1.3/bled-before.jpg) | [![Klippor med flera djup i diset](screens/1.3/bled.jpg)](screens/1.3/bled.jpg) |
| Högländerna | [![Högländerna före](screens/1.3/highlands-before.jpg)](screens/1.3/highlands-before.jpg) | [![Dalen mellan rundade bergsryggar](screens/1.3/highlands.jpg)](screens/1.3/highlands.jpg) |
| Krabi | [![Krabi före](screens/1.3/krabi-before.jpg)](screens/1.3/krabi-before.jpg) | [![Eroderad kalksten och växtlighet](screens/1.3/krabi.jpg)](screens/1.3/krabi.jpg) |
| Rio | [![Rio före](screens/1.3/rio-before.jpg)](screens/1.3/rio-before.jpg) | [![Granit och skogsbeklädda sluttningar](screens/1.3/rio.jpg)](screens/1.3/rio.jpg) |
| Wadi Rum | [![Wadi Rum före](screens/1.3/wadi-before.jpg)](screens/1.3/wadi-before.jpg) | [![Sediment i klippväggen](screens/1.3/wadi.jpg)](screens/1.3/wadi.jpg) |
| Sandstensbågen | [![Sandstensbågen före](screens/1.3/wadi-arch-before.jpg)](screens/1.3/wadi-arch-before.jpg) | [![Varmt sidoljus vid klippans fot](screens/1.3/wadi-arch.jpg)](screens/1.3/wadi-arch.jpg) |

Se också [den vulkaniska kusten i Vík](screens/1.3/vik.jpg). [Vattenfallsproven](../tests/cavern.test.ts) granskar fallets nedre höjd, fåra och bassäng på en redigerad bana. [Terrängproven](../tests/massif.test.ts) kontrollerar bland annat att de här miljöerna går att rita vid olika detaljnivåer.

### Lokala partiklar och firande

I ett bildprov i WebKit 26.0 på iMac visades alla 18 hål från tee i 980 × 596 med hög kvalitet, WebGL och rörelseoskärpa av. Spelet kördes från utvecklingsservern. För varje hål ställde provet scenen på 2,95, 6,12 och 10,50 sekunder. Det läste scenen först med, sedan utan, och slutligen med samma luftpartiklar vid exakt samma tidpunkt. Alla 54 jämförelser innehöll minst nio pixlar där en färgkanal ändrades med minst åtta steg av 255. När partiklarna återställdes skilde sig ingen pixel med två steg eller mer från första bilden. Det visar att effekten syns i en faktisk bild och är reproducerbar. Hur väl färg, rörelse och form passar platsen bedömdes också visuellt. [Rådata](measurements/1.3/local-effects.json) anger antalet pixlar med minst 2, 8 respektive 30 stegs skillnad och sedan den största skillnaden.

Samma 18 hål spelades till kopp med de [inspelade slagen](measurements/1.3/live-tour.json) i en stående 390 × 844-vy med pekstöd i WebKit. En lokal provdrivrutin stegade fysiken och läste ut fem bilder från varje avslutning. Under den första genomgången täckte [Kyotos löv hela vyn](screens/1.3/blossom-before.jpg) och en vindstrut gick in framför greenen i Vík. Ett nytt prov i båda miljöerna visade [Kyotos blommor](screens/1.3/blossom.jpg) och [Víks blåvita gnistor](screens/1.3/ice.jpg) med fri sikt till koppen. Se även [de automatiska proven av färg, rörelse och skuggor](../tests/celebration.test.ts).

## Vädret med WebGL och WebGPU vid samma tidpunkt

[Provet](../tools/weather-parity.ts) läste av WebGL direkt efter beräkningen i hörnprogrammet och jämförde resultatet med WebGPU. Det använde 4 096 partiklar vid fem tidpunkter per vädertyp, med samma vind för båda beräkningarna. Det gav **81 920 par** för regn, snö, damm och havsstänk.

Den största skillnaden i läge var **0,008 mm** avrundat uppåt. Hastigheten skilde mindre än 0,004 mm/s och ljusstyrkan mindre än 0,000003. [Mätvärdena](measurements/1.3/weather-parity.json) kommer från mjukvarurendering med SwiftShader i Chromium 141. Provet jämför resultaten före projektion. Det mäter varken fördröjningen vid överföring till spelbilden eller stabiliteten på Radeon. Kör om med `npm run test:weather`.

### När vindbyn hinner före grafikberäkningen

Beräkningen med WebGPU går parallellt med att spelet ritar nästa bild. Under tiden flyttar spelet partiklarna från senast levererade läge med deras hastighet. [Visningen](../src/render/particles/shading.ts) tar nu hänsyn till hur vinden ändrats sedan just det resultatet och till den böjda rörelsen hos snö och damm. Om en ny våg hunnit kasta upp droppar börjar de vid ytan direkt.

[Testet](../tools/weather-parity.ts) jämför den vägen med en ny beräkning i WebGL vid visningstidpunkten. Det använder de fyra banornas egna vindvillkor, frö 1914, fem starttider och fördröjningar på 2, 6, 12 och 16 fysiksteg. Här är resultaten med sex steg, 50 ms, i Chromium 141 med SwiftShader. Alla avstånd är i millimeter i spelets värld före kameran, skymmande föremål och beskärning.

| Miljö | P95 före | P95 efter | Största fel före | Största fel efter |
| --- | ---: | ---: | ---: | ---: |
| Tokyo, regn | 15,909 | 0,136 | 16,029 | 0,216 |
| Lofoten, snö | 16,209 | 0,354 | 16,642 | 0,529 |
| Wadi Rum, damm | 5,216 | 0,230 | 6,807 | 0,344 |
| Krabi, havsstänk | 7,011 | 0,054 | 10,944 | 0,070 |

I Krabi räknas avståndet för droppar som båda beräkningarna placerar över ytan. Vi räknar sena stänk separat. Vid 50 ms skulle 8 448 droppar vara över ytan. [Före ändringen](measurements/1.3/wind-before.json) var 441 av dem fortfarande under vatten. [Efter ändringen](measurements/1.3/wind-after.json) kom alla upp i tid. Över samtliga fyra fördröjningar stämde tidpunkten för stänken och det största lägesfelet bland 279 684 mätpar var 3,632 mm avrundat uppåt. Testet mäter hur väl visningen följer vinden mellan två svar. Det mäter ingen väntetid på ett visst grafikkort.

### WebGPU på grafikkort och i webbläsare

1. **Beräkningar på hårdvaran.** [Ett fristående prov](../tools/device.ts) i Chrome 159.0.8154.113 använder spelets riktiga WGSL-kod utan att skapa en WebGL-scen. AMD-kortet slutförde [20 av 20 beräkningar](measurements/1.3/webgpu-compute.json) för regn, snö, damm och havsstänk med 4 096 partiklar vardera. Alla tal var ändliga. Vid samma tid återkom samma tal. Det är rörelsedata före klippning mot banan.
2. **Spel med två grafikgränssnitt.** Vid ett tidigare spelprov på samma Mac låg fönstret på 800 × 500, grafik Mellan och 3D-upplösning 70 %. I Krabi, Tokyo och Lofoten slutfördes ett slag per hål med 692, 2 000 och 1 240 partiklar. Motorn tog emot 63 beräkningsresultat per slag. Försöket avbröts vid banbytet före slaget i Wadi Rum.
3. **Fyra omstarter av grafikdrivrutinen** registrerades av macOS under de kombinerade Chrome-proven. Den exakta orsaken är inte fastställd. [Tidigare prov](QA-1.1.md) har också visat avbrott med WebGL. Vi avbröt de kombinerade hårdvaruproven. På [Radeon R9 M390 med ANGLE Metal](../src/render/particles/runtime.ts) håller spelet därför vädret på samma WebGL-enhet som övrig grafik. Detta gäller även om WebGPU var valt i en äldre sparfil.
4. **Kontroll av skyddet.** [Webbläsarprovet](../tests/browser/particles.spec.ts) simulerar den berörda drivrutinsbeteckningen och räknar anrop till WebGPU. En putt gick att spela med noll förfrågningar om adapter. Programvarugrafik i Chromium provar också växlingen från WebGPU när beräkningsenheten försvinner. Det saknas ett nytt spelprov i hårdvaruaccelererad Chrome på den berörda datorn. Vi kan därför inte slå fast att alla drivrutinsavbrott är lösta.

Ytterligare en återställning med Chrome i systemloggen inträffade kl. 22.53 svensk tid den 29 december. Den ligger utanför de fyra hårdvaruproven. Det samtidiga provet i Chromium rapporterade SwiftShader för båda grafikgränssnitten. Loggen visar inte vilken webbsida som berördes eller vad som orsakade avbrottet.

### WebGPU i den spelbara scenen

I ett extra prov öppnades [Tokyo i byggaren](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=neon-cascade) och sedan **Provspela** i Chromium. Båda grafikgränssnitten använde SwiftShader. Bilden var 660 × 404, Mellan, 100 % 3D-upplösning. [Fyra regnbilder i följd](measurements/1.3/tokyo.json) använde de två första levererade beräkningarna för 2 000 partiklar. Vi observerade de vindvärden som faktiskt skickades till ritningen. Vinden vid beräkningen behölls mellan leveranserna och visningens vind ändrades i varje bild.

[Skärmbilden från provet](screens/1.3/tokyo-compute.png) visar hur bollen och siktet syns genom regnet. Klockan var styrd till 60 Hz. Provet kan inte användas som ett mått på prestanda. Två tidigare försök nådde sina tidsgränser innan flera bilder med beräkningsdata kunde bekräftas. Det extra provet avslutades efter Tokyo. Övriga vädertyper ingår i jämförelsen av beräkningar ovan.

## Distribution

[Den publicerade spelversionen](https://github.com/Caripson/NEXTGEN-PUTT/commit/4b7006b512280f3b9fff2530fe4f16a807000124) byggdes från en ren klon med `npm ci`. [CI](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52649034754) klarade typkontroll, lint, 376 tester i Node och bygget för `/`. [Körningen för Pages](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52649034657) byggde för `/NEXTGEN-PUTT/` och klarade 13 webbläsarprov inför publiceringen. Båda byggena innehåller 18 originalbanor och 53 lokala JavaScript-moduler. Efter rundan på Pages tillkom ett prov av de två pliktslagen. Med det klarade källkoden 377 av 377 tester i Node. Den ändringen påverkar bara tester och mätdata.

| Leverans | Filer | Okomprimerade byte | Kontroll |
| --- | ---: | ---: | --- |
| [Webbserverns rot](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.3.0/NEXTGEN-PUTT-v1.3.0-static.zip) | 385 | 112 332 269 | ZIP och lokal förhandsvisning jämförda med rotbygget |
| [Undermapp](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.3.0/NEXTGEN-PUTT-v1.3.0-pages.zip) | 385 | 112 336 142 | ZIP och GitHub Pages jämförda med projektbygget |

[Versionsfilen på Pages](https://caripson.github.io/NEXTGEN-PUTT/version.json) innehöll `98ee8db1cfba1f70` när bygget kontrollerades. Alla filer stämde, även de tolv versionerna av filmen och de två ingångarna till spelet. [Kontrollsummor](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.3.0/SHA256SUMS) täcker båda ZIP-arkiven, fjorton banfiler, de två 4K-filmerna och fyra korta lektioner med två videoformat och svensk textning.

### Webbläsare och grafik

| Prov på Ubuntu | Chromium 141 | WebKit 26 |
| --- | ---: | ---: |
| [Hela serien](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52644094917) | 120 godkända | 118 godkända, 2 överhoppade |
| [Efter byte av banbilder och menytoning](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52649033881) | 29 godkända | 28 godkända, 1 överhoppat |

Den första serien körde spelkoden i [8c3516f](https://github.com/Caripson/NEXTGEN-PUTT/commit/8c3516f8e2c19a96be3058570b61261ac1f2a44b). [Ändringarna fram till leveransbygget](https://github.com/Caripson/NEXTGEN-PUTT/compare/8c3516f...4b7006b) rör menyn, bilder och testverktyg. Den andra serien upprepade delar av den första, bland annat välkomstsidan, introt, fullskärm, tangentbord, återgång till nästa slag, draghandtag och väder. De överhoppade proven i WebKit använder Chromiums protokoll för flera fingrar och avbrutna pekhändelser. Båda ingår i Chromium. I båda motorerna användes programvarugrafik. Det är funktionstest, även när vyn har storleken av en telefon.

- [Världstouren](../tests/browser/tour.spec.ts) gick nio hål med två människor och en dator som valde slag i en Web Worker. Provet laddade om sidan under ett pågående slag och vid turbyte.
- [Kopian av Krabi](../tests/browser/remix.spec.ts) fick en flyttad kopp, en ny kvarnport och vind på 3,5 m/s. Provet kontrollerade datorns godkända provspel, 3D-vyn, ångra, export, det orörda originalet och en utmaning på samma enhet.
- [U-banan](../tests/browser/uturn.spec.ts) byggdes i tom Studio. Master spelade den importerade banan till kopp. När spelaren återvände till byggaren gick det att visa och dölja spåret.
- [Kontrollen av skärmkanter](../tools/insets.ts) utförde 979 kontroller med simulerade säkerhetsmarginaler utan rapporterade fel. Guiderna till [Världstour](TOUR.md) och [Expedition](EXPEDITION.md) visar 36 av bilderna från bildgranskningen. De fysiska enhetstesterna på iPhone och iPad återstår.

### Sparfiler från version 1.0, 1.1 och 1.2

[Uppgraderingsprovet](../tools/upgrade.ts) kördes i WebKit 26 på iMac för de tre utgivna rotversionerna. Kontrollsumman för varje äldre arkiv stämde med respektive GitHub-utgåva. I varje version skapade provet ett verifierat hål i Course Studio, sparade en favoritrepris och påbörjade en match med två människor och en dator. Därefter byttes filerna på samma webbadress till rotbygget `294e52c1586fd983` och sidan laddades om med samma lagring. Ljudet var avstängt.

| Tidigare version | Match efter omladdning | Verifierat hål efter export | Favorit och Slå det där! |
| --- | --- | --- | --- |
| [1.0](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.0.0) | 1 slag registrerat | Identisk banfil | Slaget matchat |
| [1.1](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.1.0) | 1 slag registrerat | Identisk banfil | Slaget matchat |
| [1.2](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.2.0) | 1 slag registrerat | Identisk banfil | Slaget matchat |

Alla tre matcherna spelades färdigt med samma deltagare och kom till scorekortet. Jämförelsen av banorna gjordes efter inläsning av JSON. Provet täcker uppdatering med bibehållen lokal lagring. En tömd webbläsare saknar sparfilerna.

### Tidigare prov under utvecklingen

Den [första publiceringen av 1.3](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52559623718) gick via en ren installation i Ubuntu. 313 automatiska kontroller i Node och 13 spel- och byggflöden i Chromium gick igenom. När GitHub Pages visade den nya versionen jämförde [distributionsverktyget](../tools/deployment.ts) alla 377 filer, totalt 111 866 525 byte, med den lokala produktionskatalogen. Inga filer skilde sig. Den summan omfattar alla filmversioner, banor och musikstycken. Spelet hämtar materialet efter behov.

Välkomstsidan har två alternativa bildlänkar. Webbläsaren kan börja hämta rätt utslagsbild i Krabi innan gränssnittet laddat. Med det nya landskapet använder stående skärmar upp till 720 CSS-pixlar den mindre filen på 129 322 byte. Övriga använder den liggande bilden på 334 564 byte. Spelets direkta ingång under `/play/` behöver ingen av dessa bilder.

Räckvidden för varje hinder beräknas nu när banan byggs. På banor med fyra eller fler rörliga delar sorteras hindren även i rutor om 1,5 m. [Jämförelsen](../tests/relief.test.ts) använder samma bana med åtta hinder med och utan rutindelning. Den jämför 705 lägen vid fyra olika säkerhetsavstånd samt 72 hela slag. Efter en kontakt som flyttar bollen fortsätter beräkningen i den ordning som står i banfilen.

De två ZIP-filerna i [utgåvan](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.3.0) är avsedda för `/` respektive `/NEXTGEN-PUTT/`. Se [publiceringsguiden](PUBLISHING.md) för kontroll av filerna och instruktioner för den som vill bygga själv.
