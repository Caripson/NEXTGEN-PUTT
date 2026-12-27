# NEXTGEN PUTT 1.0 · Testprotokoll

27 december 2026 · [Arkiv för 1.0](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.0.0) · [Kör testerna för 1.0](https://github.com/Caripson/NEXTGEN-PUTT/blob/v1.0.0/docs/PUBLISHING.md) · [Testprotokoll för 1.1](QA-1.1.md)

## Produktionsbygge

En ren klon av det publika repot byggdes med Node.js 22.17.0, npm 11.7.0, låsfilen och `npm ci`. Återskapade banor, schema och exempelfiler gav ingen Git-differens. Typkontroll i strict-läge, ESLint, samtliga 57 Node-tester, kontroll av licenser och statiska byggen för båda sökvägarna gick igenom. `npm audit` rapporterade 0 kända sårbarheter vid testet.

| Sökväg | Filer | Lokala JS-moduler | JS efter gzip, samtliga moduler |
| --- | ---: | ---: | ---: |
| `/` | 36 | 19 | 294 424 byte |
| `/NEXTGEN-PUTT/` | 36 | 19 | 294 423 byte |

Summan omfattar även delar som läses in senare. Vid första besöket hämtades en enda hålfil, Krabi. Båda byggena packades som zip-filer, packades upp, jämfördes med respektive original och provades över HTTP utan utvecklingsserver. Produktionsfilerna för Pages kontrollerades också mot den publika adressen. Alla 36 svarade med HTTP 200 och innehållet stämde byte för byte med bygget från klonen, totalt 1 094 820 byte. Kontrollen omfattade även AI-workern, schemat, den ordnade exempeltouren och licenserna.

## Hål och fysik

[16 inspelade slagserier](../tests/fixtures/tour.json) använder det vanliga slagkommandot med riktning, kraft och tidpunkt. [Tourtestet](../tests/tour.test.ts) läser originalen genom importören, använder frö 2026 med varje håls standardväder och kontrollerar vad bollen faktiskt träffar. Datorn har ingen tillgång till testserierna.

| Hål | Par | Första vägen | Slag | Alternativ | Slag |
| --- | ---: | --- | ---: | --- | ---: |
| Tylösand | 2 | Krönet | 1 | Samma | 1 |
| Stockholm | 2 | Mässingsvallen | 1 | Runt båthuset | 2 |
| Vík | 3 | Vindbron | 1 | Lävägen | 2 |
| Kinderdijk | 3 | Kvarnporten | 1 | Sidorännan | 2 |
| Madeira | 3 | Doserade kurvan | 1 | Samma | 1 |
| Wadi Rum | 3 | Två mässingsvallar | 1 | Förbi sanden | 2 |
| Kyoto | 3 | Övre bron | 1 | Undre rännan | 2 |
| Singapore | 4 | Diagonalhoppet | 2 | Takrampen | 2 |
| Krabi | 4 | Hopprampen | 2 | Yttre bryggan | 2 |
| **Tour** | **27** | | **11** | | **16** |

- Båda rundorna gav identiska slutlägen, rotationer, poäng, tidsstämplar och ordnade händelser vid simulerad rendering i 30, 60 och 120 bilder/s i samma JavaScript-motor. Toleransen i jämförelsen är noll. Olika motorer kan avrunda flyttal olika nära en träffgräns.
- [Fysiktesterna](../tests/physics.test.ts) kontrollerar fem stoppsträckor mot modellen med 3 cm tolerans, reflektionsvinkel i full fart mot en tunn sarg, skarvar, hopp, öppningar, lä, roterande blad och spel på båda nivåerna av en bro. Ett kantträffstest vid 44,6 procent går nästan ett helt varv och faller i. Vid 44,7 procent stannar bollen utanför. En hård rak putt passerar koppen. Se [modell och gränsvärden](PHYSICS.md).
- Ytterligare 2 160 utslag från tee prövade 24 riktningar med 15 graders mellanrum, fem kraftnivåer och två tidslägen på varje bana. Vid 2 076 slag stannade bollen på en torr spelyta, 78 gick i vattnet och sex i koppen. Inga tekniska återställningar inträffade. Varje slag gav exakt en sluthändelse. Det längsta varade 1 286 steg, cirka 10,72 sekunder. Detta är ett hållbarhetstest av fysiken, ingen mätning av spelskicklighet.
- En separat provbana lät bollen passera under en kopp med bara 1 cm marginal mellan boll och bro. På övre planet sänktes putten i samma kopp. En [importerad bana](screens/shore.jpg) hade greenen 6,5 cm över vattenytan. Även där gav en putt i koppen korrekt resultat medan ett slag över en oskyddad kant gav vattenplikt.
- [Regeltesterna](../tests/match.test.ts) täcker plikt, teknisk återställning, åtta slag inklusive plikt, turordning och exakt en bokföring vid omladdning. [Repristesterna](../tests/replay.test.ts) jämför den inspelade tidslinjen med det faktiska slaget och kontrollerar att en utmaning lämnar tidigare poäng orörda.

## Datornivåer

Samma 30 frön per hål och nivå gav 1 620 försök. Medelvärdet inkluderar plikter och resultat vid maxgränsen. Ett sänkt åttonde slag räknas som ett avslutat hål. Inga tekniska återställningar inträffade. [Resultat per hål](AI_RESULTS.md) och [samtliga försök](ai-trials.csv) kan återskapas med `npm run benchmark`.

| Nivå | Slag per hål | I kopp | Andel | Vattenplikter |
| --- | ---: | ---: | ---: | ---: |
| Rookie | 3,15 | 265/270 | 98,1 % | 68 |
| Casual | 2,30 | 269/270 | 99,6 % | 20 |
| Club | 2,00 | 270/270 | 100 % | 3 |
| Pro | 1,73 | 270/270 | 100 % | 0 |
| Expert | 1,51 | 270/270 | 100 % | 1 |
| Master | 1,24 | 270/270 | 100 % | 0 |

I Tylösand sänkte Expert och Master samtliga 30 försök på ett slag. På Madeira behövde Casual totalt 60 slag och Club 61. Båda fick en trea, men bara Casual fick en etta. I Wadi Rum var snittet 2,37 för både Casual och Club. Casual fick 19 tvåor och 11 treor. Club fick 20 tvåor, nio treor och en fyra. Resultaten visar en tydligare nivåskillnad över nio hål än på enstaka banor. Jämförelsen använder varje nivås fulla antal simuleringar. Spelversionens worker har dessutom en tidsgräns och ett reservslag.

I [ett separat test](../tests/opponent.test.ts) fick en försenad worker passera sin tidsgräns. Spelet utförde ett enda lagligt reservslag vid planerad tid. Ett sent svar från ett tidigare avbrutet uppdrag ändrade varken bolläge eller poäng.

Master klarade också ett nytt U-format hål utan förskrivna delmål. Den separata webbläsarkontrollen byggde hålet från tomt i Course Studio, exporterade och importerade det och kontrollerade att ett riktigt provspel kunde verifiera versionen.

## Webbläsare och grafik

Playwright 1.56.1 körde Chromium 141.0.7390.37 med SwiftShader och WebKit 26.0 på macOS. Mobilstorlekar och pekinmatning kördes på samma Mac. Testerna använde den statiska produktionsversionen.

I [den lokala webbläsarsviten](BROWSER_RESULTS.md) klarade Chromium 29 av 29 flöden på 12,5 minuter och WebKit 28 av 28 tillämpliga flöden på 7,7 minuter. Testet av två samtidiga pekpunkter via Chromium DevTools Protocol kördes enbart i Chromium. Båda motorerna körde övriga avbrottstester. Sviten kördes en motor i taget, utan automatiska omförsök, mot det uppackade Pages-arkivet. Även det uppackade rotbygget klarade start- och omladdningsproven i båda motorerna.

Vid en [fristående körning på GitHub Actions](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52135956953) byggdes samma revision från källkod på två separata Ubuntu 24.04-maskiner. Varje jobb kontrollerade först alla 36 statiska filer. [Chromium](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52135956953/job/161213498949) fick 29 godkända flöden på 11,8 minuter och [WebKit](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52135956953/job/161213499284) fick 28 på 9,5 minuter. Båda klarade de 31 ljudproven. Linux-körningarna använde programvarurendering. Vid rotation i Linux-versionen av WebKit användes ett storleksändrat pekfönster med samma pixeltäthet eftersom GTK behåller mobilvyns ursprungliga CSS-mått vid rotation. Det separata surfplatteprovet startade direkt i mobilvyn.

- Hela touren spelades via gränssnittet med två människoplatser och en Master i en worker. Testföraren styrde de två människoplatserna med vanliga musdrag, kraftreglaget och slagknappen. Den läste sparjournalen för att kontrollera bollägen, frö, tur och väntande slag vid omladdning under slag och vid överlämning. Varje håls scorekort och totalsummor kontrollerades.
- Separata flöden täckte särspel och revansch, åtta deltagare, upprepade överlämningar, menyer, paus, svensk och engelsk text, aktivt ljud efter interaktion, volym, uppspelning, favoriter och Slå det där!
- Vid oavgjort mellan åtta spelare efter 27 hål kontrollerades att namnen, totalsumman och skillnaden mot par fick plats i alla sex fönsterformat. Testet växlade mellan hålen med pilar och meny. Det verifierade även att knapparna i slutvyn rymdes på skärmen och var minst 44 × 44 CSS-pixlar.
- I Course Studio provades bland annat flyttad kopp, kvarnport och ändrad vind på en kopia av Krabi, provspel med Master och utmaning av en vän. Testerna omfattade även egna spellistor, ogiltiga filer, ångra och gör om, sparhistorik, återställning samt export från minnet när lagring var avstängd.
- Ingen extra putt registrerades vid andra pekaren, avbruten pekhändelse, tappad pointer capture, rotation, fokusförlust eller simulerat flikbyte under laddning. En giltig gest gav ett slag. Chromium användes dessutom för två samtidiga pekpunkter genom DevTools-protokollet.
- Layouten granskades vid 1280 × 720, 390 × 844, 320 × 568 och 820 × 1180 samt i de omvända telefon- och surfplatteformaten. Det svenska pekflödet roterade från stående till [liggande telefon](screens/phone-landscape.jpg) med pixeltäthet 3 och tillbaka igen. En [liggande surfplatta](screens/tablet.jpg) med pixeltäthet 2 startade direkt i mobilvyn, ändrade siktet, växlade mellan de tre kamerorna, återställde vyn och slog en putt. Testerna kontrollerade bland annat 44 × 44 CSS-pixlar för spelkontroller, fria träffytor och synligt tangentbordsfokus.
- För varje hål tog galleriet en bild av slagvyn, översikten och vyn uppifrån i sju fönsterformat. I alla 189 vyerna kontrollerade verktyget om startbollen eller koppen hamnade bakom någon kontroll. När koppen låg utanför slagvyn kontrollerades flaggpilen. Exempel är [Vík](screens/vik-top.jpg) och [Krabi](screens/krabi-top.jpg) i 320 × 568 samt [Krabi med kraften på vänster sida](screens/krabi-overview.jpg) i 568 × 320. Speltestet mäter dessutom reglagens lägen i båda lägena för slagkraft och jämför med kameran på samtliga banor.
- [Åtta simulerade kombinationer av skärmstorlek och reserverade kanter](../tools/insets.ts) testades i en separat WebKit-flik. Testet ersatte CSS-värden för skärmens säkra marginaler i testsidan. Som mest reserverades 59 CSS-pixlar överst eller på var sida och 34 nederst. De fasta kontrollerna i menyerna, de två kraftlägena och editorn fick 574 kontroller av storlek, placering och överlapp. Innehållet i rullbara paneler ingår inte. Bland exemplen finns [telefonmenyn](screens/safe-menu.jpg), [utfälld panel](screens/safe-panel.jpg), [infälld panel](screens/safe-compact.jpg) och [liggande surfplatta](screens/safe-tablet.jpg). Det går att upprepa testet med `npm run test:insets`. Testet säger inget om vilka marginaler en viss fysisk enhet faktiskt ger.
- Ett [128 meter långt importerat hål](screens/long-lane.jpg) provades i stående och liggande telefonformat. Testet läser färgpixlarna i editorns ritlager, kontrollerar att HTML-knapparna lämnar markörerna fria och väljer startplattan med ett tryck. I ett annat prov var [Senaste slaget och 3D](screens/studio-phone.jpg) tillgängliga efter ett provspel på 320 × 568.
- Skärmbilder granskades för alla nio platser, [huvudmenyn](screens/krabi.jpg), [editorn](screens/studio.jpg), [scorekortet](screens/score.jpg), [27 hål på telefon](screens/score-phone.jpg), en [låg tunnel](screens/tunnel.jpg), en [bro](screens/bridge.jpg), [Slå det där!](screens/challenge.jpg) och skymningen i Krabi. Kameratestet jämför bollens projektion och sikten förbi banans olika höjdnivåer. Bildgranskningen ledde bland annat till flyttade växter, bättre kameraföljning och mer utrymme för kontroller i liggande telefonläge.

### En tidigare tidsgräns

Vid en lokal Chromium-körning av [fc9a7c9](https://github.com/Caripson/NEXTGEN-PUTT/commit/fc9a7c94f09794a2e6bd6f0158cd7f3fb7053f7d) kördes även andra webbläsartester på Macen. Lagringsprovet nådde åtgärdsgränsen 42 sekunder i väntan på mallen **Första putten**. Det hade ännu inte försökt exportera något. Samma version klarade provet på Linux och vid tre separata omkörningar på Macen med oförändrad tidsgräns. Hela provet tog då 22,4, 17,1 och 18,1 sekunder. På leveransbygget gick provet igenom på 9,6 sekunder i Chromium på Macen och på 7,0 sekunder i Chromium på Linux. Den specifika orsaken till den tidigare väntetiden är inte fastställd.

## Tre nedladdningsbara exempel

[Bygguiden](STUDIO.md) utgår från tre hål som skapades i det svenska gränssnittet på den publika sidan. Kvällsputten utgick från en mall. Lyktorna i Krabi är en kopia med flyttad kopp, en roterande port och starkare vind. Returen byggdes från tomt. Efter export och import fick alla tre en ny lokal identitet och identiska delar. Master sänkte bollen på ett, två respektive två slag i dessa provspel. [De automatiska exemplen](../tests/studio-examples.test.ts) läser filerna på nytt och verifierar kommandona med samma fysik som i editorn.

Med 46,7 procent kraft och riktning 0° gick första putten i vid alla 30 prövade kombinationer av vindfrö och släpptid. Den automatiserade vägen från sidladdning via namn och vind till spel och verifierat hål i editorn tog 11,89 sekunder i WebKit vid ett mätt tillfälle. Tiden gäller en testförare som kände till alla steg. Ingen nybörjare har tidtagits.

## Ljud

[WebKit](measurements/audio-webkit.json) och [Chromium](measurements/audio-chromium.json) klarade vardera 31 ljudprov vid 48 kHz i två kanaler. `npm run test:audio` kompilerar spelets ljudkod separat med Vite. Webbläsarens `OfflineAudioContext` renderar ljudgrafen med styrd tid. Inga mikrofoner eller högtalare används.

- Nio miljöer med vindstyrka noll mättes i 4,5 sekunder vardera. Kombinationen av effektivvärde och antal nollgenomgångar skilde varje plats från de andra. De fem underlagen gick att skilja åt på samma sätt med bollen i 5 m/s.
- Proven av putt, studs, rullning, vind och tystnad varade en sekund. Rulljudets effektivvärde vid 8 m/s var 3,22 gånger nivån vid 0,6 m/s. En stark träff mot trä gav 5,72 gånger den svaga träffens nivå. Isolerad vind från motsatta riktningar gav högst nivå i olika stereokanaler.
- En träff i Wadi Rum gav en efterklang efter 420 ms från provets början. Samma slag i Krabi var då tyst. Paus, avstängt ljud och boll i vila med omgivningsljudet av gav ingen signal.
- Råfilerna anger normaliserade toppvärden, effektivvärde (RMS), RMS per kanal, RMS från 420 ms och antal nollgenomgångar i vänster kanal. Ingen enskild provsignal nådde full skala. Detta mäter signalen före uppspelning. Hur en viss högtalare återger den behöver bedömas separat.

## Scenbyten

[Resurstestet](../tools/resources.ts) gick fyra varv genom banväljaren vid 960 × 600 i WebKit för var och en av de tre fasta grafiknivåerna. För varje förhandsvisning räknade testet de WebGL-objekt som skapats före bytet och fortfarande inte hade frigjorts. Antalet var konstant vid alla 36 mätpunkterna per nivå. Synliga båtar och kvarnvingar påverkar vilka objekt som ritas i den nya scenen, så testet särredovisar den aktuella scenen. Måttet täcker explicita anrop för att skapa och frigöra objekt i spelvyn. Det mäter varken total minnesåtgång eller drivrutinens interna cache.

| Grafik, rådata | Buffertar | Texturer | Program | Shaderobjekt | Bildbuffertar | Renderbuffertar | Vertex Array-objekt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Låg](measurements/webgl-low.json) | 10 | 7 | 3 | 0 | 3 | 0 | 3 |
| [Mellan](measurements/webgl-medium.json) | 10 | 7 | 7 | 0 | 3 | 0 | 5 |
| [Hög](measurements/webgl-high.json) | 10 | 7 | 7 | 0 | 3 | 0 | 5 |

## Uppmätta bildtider

iMac 17,1 från 2015 med Intel Core i5-6500 3,2 GHz, 32 GB RAM, AMD Radeon R9 M390 2 GB och macOS 13.7.8. WebKit rapporterade den maskerade grafiksträngen `Apple GPU`. Mätningarna gjordes i det [statiska Pages-bygget 4dae863](https://github.com/Caripson/NEXTGEN-PUTT/commit/4dae8636c6b081751fbe25a00ec8b9f0a58db874) på en lokal HTTP-server. `npm run perf` tog tidsstämplar från `requestAnimationFrame` efter 3,2 sekunders uppvärmning i menyn och i siktesläget. Ett slag med 79,8 procent kraft mättes från släpp till nästa putt på Krabis green.

Varje cell visar **medelvärde i ms / 95:e percentilen i ms / bilder per sekund**. Länkarna innehåller varje uppmätt bildintervall. Alla fyra rader är körda på Macen.

| Fönster, pixeltäthet, grafik | Renderad yta | Meny | Sikte | Hopp |
| --- | --- | --- | --- | --- |
| [1280 × 720, 1×, Auto](measurements/webkit-1280x720-dpr1-auto.json) | 1280 × 720 | 16,88 / 19 / 59,23 | 16,72 / 18 / 59,81 | 16,67 / 18 / 59,99 |
| [390 × 844, 3×, Auto](measurements/webkit-390x844-dpr3-auto.json) | 538 × 1164 | 16,66 / 19 / 60,03 | 16,67 / 18 / 60,00 | 16,86 / 18 / 59,29 |
| [1180 × 820, 2×, Auto](measurements/webkit-1180x820-dpr2-auto.json) | 1628 × 1131 | 16,67 / 19 / 59,99 | 16,81 / 19 / 59,48 | 16,82 / 19 / 59,47 |
| [1440 × 900, 1×, Hög](measurements/webkit-1440x900-dpr1-high.json) | 1440 × 900 | 16,67 / 19 / 60,00 | 16,68 / 18 / 59,96 | 16,67 / 18 / 60,00 |

Av 3 269 bildintervall var åtta längre än 34 ms. Det längsta var 77 ms under hoppet i telefonformat. Vid kontroll före och efter respektive körning rapporterade macOS en tillåten processorhastighet mellan 80 och 100 procent. Bildintervallen omfattar webbläsarens schemaläggning. Separat GPU-tid, inmatningslatens och energiåtgång har inte mätts.

### Hela touren i WebKit

[Ett separat varv genom alla nio hål](measurements/webkit-tour.json) använde Auto i 1280 × 720 med pixeltäthet 1. `TOUR=1 npm run perf` öppnade ett vanligt provspel i taget, mätte 180 intervall vid siktning och följde ett slag med 32 procent kraft tills nästa slag blev möjligt. Tider anges i millisekunder. För samtliga 3 259 intervall var medeltiden 16,75 ms, motsvarande 59,70 bilder/s. Den 95:e percentilen var 19 ms. Fyra intervall var längre än 34 ms, ett på Madeira och tre i Wadi Rum. Det längsta var 94 ms.

| Hål | Sikta, bilder/s | p95 | Slag, bilder/s | p95 | Längsta intervall |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tylösand | 59,98 | 19 | 59,98 | 19 | 26 |
| Stockholm | 59,96 | 18 | 60,03 | 20 | 28 |
| Vík | 59,31 | 20 | 59,74 | 19 | 33 |
| Kinderdijk | 59,96 | 19 | 60,21 | 20 | 30 |
| Madeira | 59,80 | 19 | 58,63 | 21 | 66 |
| Wadi Rum | 58,69 | 19 | 58,65 | 20 | 94 |
| Kyoto | 59,66 | 20 | 60,04 | 19 | 31 |
| Singapore | 59,98 | 18 | 59,98 | 19 | 26 |
| Krabi | 60,00 | 18 | 60,00 | 21 | 30 |

### Chromium med programvarurendering

SwiftShader ritade 697 × 456 pixlar med processorn i ett fönster på 840 × 550 med grafiknivå Låg. Macen hade fyra processorkärnor. Jag upprepade provet på samma dator med samma spelbygge. Belastningen var hög vid båda tillfällena. Det högsta avlästa enminutsvärdet från `uptime` var 19,83 under första provet och 111,73 under det andra. Vid den senare avläsningen angav macOS en processorgräns på 22 procent. Båda körningarna använde `ENGINE=chromium SOFTWARE_GL=1 WIDTH=840 HEIGHT=550 DPR=1 DETAIL=low SAMPLES=72 npm run perf` med `GAME_URL` pekande på det uppackade Pages-bygget. Tabellen visar **bilder per sekund / 95:e percentilen i ms**.

| Körning | Meny | Sikte | Hopp |
| --- | ---: | ---: | ---: |
| [Första provet](measurements/chromium-840x550-software.json) | 0,79 / 2 699,9 | 2,38 / 1 116,7 | 4,47 / 283,3 |
| [Andra provet](measurements/chromium-840x550-software-repeat.json) | 1,52 / 2 049,9 | 1,95 / 1 833,2 | 3,09 / 683,3 |

Programvarurenderingen räckte för funktionstesterna. På den här datorn behövs hårdvaruaccelererad WebGL 2 för jämn bollrörelse. De här mätningarna beskriver inte prestandan i Chrome med grafikkortsacceleration.

## Mät i en vanlig Safari-flik

Öppna **Inställningar → Spel → Mät bildtid**. Återgå till spelet. Välj ett hål och gör några puttar. Gå tillbaka via **Paus → Inställningar**. När tidsserien innehåller bildintervall visas antal intervall, bilder per sekund, 95:e percentilen och det längsta intervallet. **Exportera bildtider** hämtar en JSON-fil med upp till 1 800 senaste intervall. Den innehåller även fönstrets storlek, pixeltäthet, renderingsyta, plats, valt grafikläge och faktisk detaljnivå.

Mätningen är avstängd från början och aktiveras separat för varje flik. Den omfattar siktning och bollrörelse. Menyer, överlämning, överflygning, paus och repriser räknas bort. Data ligger i minnet tills mätningen stängs av eller sidan laddas om. Inga spelarnamn eller egna bannamn ingår. Börja ett nytt prov med **Nollställ mätning**.

## Begränsningar och nästa hårdvarutest

- Målet är 60 bilder/s på modern dator och stabila 30 på en representativ iPhone och iPad. Ingen fysisk iPhone eller iPad fanns tillgänglig. Telefon- och surfplatteformaten ovan säger därför inget säkert om prestanda eller värmeutveckling på iOS och iPadOS.
- Två tidigare körningar i hårdvaruaccelererad Chrome och en i WebKit på denna äldre iMac förlorade WebGL-kontexten i samband med att macOS registrerade GPU-omstarter. Orsaken är inte fastställd. Bollväljaren använder nu samma materialkartor som spelbollen och ritar sin roterbara sfär utan att öppna en andra WebGL-kontext. Spelet pausar om kontexten förloras. Testerna återställde en avsiktligt förlorad kontext under laddning i WebKit och i Chromium med SwiftShader. Båda kunde spela vidare utan extra slag.
- Prova en hel tour i en vanlig Safari-flik på båda enheterna. Anteckna modell, OS-version, grafikläge, värme efter minst 20 minuters spel, bildtider, minne och eventuell omladdning. Kontrollera säkra kanter med Safari-fältet in- och utfällt samt vid rotation, tvåfingerszoom, appbyte under laddning och återgång från låst skärm.
- Kontrollera även att ljudet hörs och återupptas efter avbrott, att en fil kan delas via Filer och att ett lokalt utkast överlever en omstart. De automatiska ljudtesterna analyserade webbläsarens ljudsignal. Fysiska mobilhögtalare har inte provats.
