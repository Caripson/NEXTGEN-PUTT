# NEXTGEN PUTT 1.2 · Mätningar och spelprov

28–29 december 2026 · [Spelbygge](https://github.com/Caripson/NEXTGEN-PUTT/commit/cac80bf8adb9a0a4e570966d9b4153aedbff9511) · [Kör proven själv](PUBLISHING.md) · [Testprotokoll för 1.1](QA-1.1.md) · [Bilder från alla nio utslag](GRAPHICS-1.2.md)

[Dra i bollen och gå vidare](#från-utslag-till-nästa-hål) · [Course Studio](#course-studio) · [Fysik och datorer](#fysik-och-datorer) · [Äldre sparfiler](#äldre-sparfiler) · [Grafik](#grafik-och-första-bild) · [Bildtider](#bildtider) · [Laddning](#tid-till-första-användbara-vy) · [ZIP-filer](#från-ren-klon-till-zip) · [Riktiga enheter](#kvar-att-prova-på-hårdvara)

## Spelprov på GitHub och Mac

[Alla webbläsarprov med tider](BROWSER_RESULTS-1.2.md) · [Körning och bilder](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52394815548) · [Spelbyggets CI](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52394816264)

Bygget klarade TypeScript i strikt läge, ESLint och 276 tester i Node. En statisk server på Ubuntu 24.04 levererade produktionsbygget under `/NEXTGEN-PUTT/`. Varje testgrupp hämtade samtliga 254 filer och jämförde innehållet med det lokala bygget, totalt 12 365 164 byte per grupp. Testerna hade noll automatiska omförsök.

| Motor | Genomförda och godkända | [Nio hål](../tests/browser/tour.spec.ts) | [Ljudprov](../tools/audio.ts) |
| --- | ---: | ---: | ---: |
| Chromium 141 med SwiftShader | 88 av 88 | 7,0 min | 36 av 36 |
| WebKit 26 med Mesa | 86 av 86 tillämpliga | 3,8 min | 36 av 36 |

Båda motorerna spelade en hel världstour via gränssnittet med två platser för människor och en för datorn. Testprogrammet styrde de två första spelarna via sikte, kraftreglage och slagknapp. Det laddade om spelet under ett slag och vid en överlämning. Efter varje hål kontrollerade det de tre spelarnas poäng mot summan av deras slag. Båda motorerna kontrollerade [repris och utmaning](../tests/browser/replay.spec.ts) samt [återställning med otillgänglig lagring](../tests/browser/recovery.spec.ts). Två extra prov skickar flera pekpunkter genom Chromiums protokoll. Ljudproven renderar till en stereobuffert med 48 000 sampel per sekund och mäter bland annat effekter, vindriktning och tyst läge.

På Mac klarade WebKit [start och omladdning](../tests/browser/smoke.spec.ts) på 16,7 s från det uppackade Pages-arkivet. I en tidigare mätning med en samtidig inspelning och hög systembelastning hann Chromium med SwiftShader inte hitta kraftreglaget inom 45 s efter omladdning. Reglaget fanns i den efterföljande ögonblicksbilden. Med inspelningen avstängd gick samma prov igenom med oförändrad kod och tidsgräns. Hela det lokala Chromiumprovet tog 2,7 min. På GitHubs Linux-dator tog motsvarande prov 34,2 s.

I [en tidigare körning](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52308602137) avbröt jag ett WebKit-jobb som hade fastnat under installationen. Chromium hittade då felet vid tryck på välkomstsidan som beskrivs nedan. Tiderna i tabellen kommer från den nya kompletta körningen efter rättningen.

## Bygg om från välkomstsidan

[Pennan på telefon](screens/1.2/welcome-mobile.jpg) · [Knappen på dator](screens/1.2/welcome.jpg) · [Tillbaka till de egna kopiorna](screens/1.2/remix-library.jpg)

Jag öppnade alla nio original via **Bygg om** på den svenska välkomstsidan i WebKit på Mac vid 1180 × 820. Varje gång hämtades en enda banfil. Jag exporterade respektive kopia och jämförde delarna, villkoren, par, versionsnummer och id med originalet. Varje kopia fick ett unikt id och version 1. Efter omladdning fanns alla nio kvar i **Mina banor**. I [en tionde kopia med porten förvald](screens/1.2/remix-gate.jpg) placerade jag porten, ångrade och jämförde den exporterade dellistan med originalets. [Resultat för varje fil](measurements/1.2/tour-remix.json).

På en smal skärm kunde ett långt ortsnamn först flytta pennan mellan bilderna. På liggande telefon vid 568 × 320 ändrade en extra rad placeringen med 7 pixlar. Jag anpassade mellanrummen och delade upp ort, namn och par på tre rader på små skärmar. Efteråt bläddrade jag igenom alla nio hålen i 25 storlekar med båda språken och två motorer. I alla **900** visningar var träffytorna för ortsnamn, penna och pilar åtskilda och minst 44 × 44 CSS-pixlar. Pennan och båda pilarna behöll sina positioner vid byte av bana.

[Chromium på GitHub](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52308602137/job/161773192102) fångade senare ett fall under själva trycket. Vid bytet till Stockholm låg högerpilen 1 CSS-pixel lägre än i vila. En allmän tryckeffekt flyttade länkar och knappar. Det gick att återskapa vid ett kvarhållet tryck på pennan. Nu används färg som återkoppling och de nio platsmarkörerna har en gemensam, fast bredd även när man bläddrar under animeringen. [Webbläsarprovet](../tests/browser/welcome.spec.ts) håller nere var och en av de tre kontrollerna och jämför deras positioner exakt med viloläget.

Efter ändringen körde jag om alla 900 visningarna med animeringar och höll dessutom nere pennan och de båda pilarna en gång per språk, storlek och motor. Samtliga 300 kontroller under tryck gav oförändrad position och storlek. [Mätdata från de 100 serierna](measurements/1.2/gallery-controls.json) innehåller motor, språk, skärmmått och största skillnaderna i placering och höjd. Under `positions` finns X, Y, bredd och höjd för pennan, vänsterpil och högerpil i ordning. Värdena var identiska för alla nio hål i respektive serie. Under `presses` står 1 för aktiv knapp och nästa tal för den största avvikelsen i CSS-pixlar.

Jag öppnade även de fyra avsnitten i **Bygg vidare på spelet** i WebKit på både svenska och engelska. Jag jämförde länkarna med [de tjugo filerna i projektet](measurements/1.2/develop.json) och provade hur [guiden för spelbara hinder](screens/1.2/develop-phone.jpg) ser ut på liten skärm.

I WebKit gick jag också runt hela bildgalleriet, öppnade de fyra fällbara avsnitten och valde alla 89 delar i var och en av de tre startmiljöerna på välkomstsidan. Båda språken gav [samma 350 unika länkar](measurements/1.2/welcome-links.json). Jag kontrollerade adresserna till 311 val i spelet, 24 filer på GitHub, fyra avsnitt på sidan, tio banfiler och projektets startsida. Detta prov läser adresserna och jämför del, mall och bana. Det startar inte 311 nya spel.

### Banväljaren på korta skärmar

I ett tidigare [provbygge](https://github.com/Caripson/NEXTGEN-PUTT/commit/3f1cd0b8c43f976451ed4f802ffe031b72806e18) fick penna och pilar plats vid 375 × 667, men den nedre raden med hålnummer och par hamnade delvis under fönsterkanten. Jag mätte även ortslänken som innehåller hela bildtexten. Det gav 27 fall utanför synfältet i 250 visningar med WebKit på Mac. En annan ytterlighet var 1 920 × 670 där själva bollen försvann under kanten.

| Tidigt i arbetet | Med plats för bildtexten |
| --- | --- |
| ![Delvis dold rad med hålnummer](screens/1.2/first-view-early.jpg) | ![Hela bildtexten i samma fönster](screens/1.2/first-view-phone.jpg) |

Efter ändringen mätte jag länken till hålet, knappen **Bygg om**, pilarna och startknapparna i 125 fönsterstorlekar per språk och webbläsare. I [alla 500 visningar](measurements/1.2/first-view.json) på svenska och engelska i WebKit och Chromium rymdes hela raden med banans namn, hålnummer och par. Minsta marginal till fönstrets nederkant var sex CSS-pixlar. Den första serien i filen visar det äldre provet. I varje rad mäts marginalen från de yttersta kontrollerna till nederkant (`spare`) och till sidorna (`left`, `right`).

[Liggande telefon, 844 × 328](screens/1.2/welcome-short.jpg) · [Brett fönster, 1 920 × 670](screens/1.2/first-view-wide.jpg)

### Text mot banbilderna

[Kontrastprovet](../tools/contrast.ts) mätte välkomstsidans nio bilder och spelmenyn i 15 storlekar på svenska och engelska i WebKit. Den första mätningen vid 667 × 375 visade 4,44 mot 1 på två punkter bakom den engelska introduktionen i Kinderdijk. Jag mörkade toningen bakom texten och navigeringen och körde om hela provet. Det blev 300 vyer, 4 344 textavsnitt och 1 804 931 mätpunkter. Lägsta uppmätta kontrast var nu 5,08 mot 1. Inga provpunkter låg under gränserna 4,5 för vanlig text och 3 för stor text. Verktyget jämför textens färg med bakgrunden när själva texten och skuggan dolts. Mätningarna täcker ett urval av textrutor och ögonblick. De är inte ett fullständigt tillgänglighetstest. [Samtliga mätningar per avsnitt](measurements/1.2/contrast.json).

## Från utslag till nästa hål

Vid ett [drag på bollen](../tests/browser/pull.spec.ts) står kameran stilla. Längden bakåt styr kraften och rörelsen tvärs över styr vinkeln. Vid noll eller avbrott återställs utgångsvinkeln. Provet börjar med ett tryck utan rörelse och ett avbrutet drag. Det upprepar försöket med Escape, förlorad pekarkontakt, avbruten pekhändelse, rotation och flikbyte. Efter ett giltigt släpp jämförs slag, bolläge och rotation mot samma kommando i fysikmotorn. En andra serie använder Chromiums protokoll för inmatning med två fingrar.

Jag höll musknappen nere i Krabi på Mac, 1 180 × 820. Vid ett drag åt höger och sedan åt vänster visade mätaren [−6,4°](screens/1.2/aim-left.jpg) och [+6,4°](screens/1.2/aim-right.jpg) med 71,7 % kraft i båda lägena. Nästa kontroll ändrade kraften med samma sidoläge. Efter avbrott och en ny laddning jämförde jag det registrerade slaget med siffrorna i bilden.

| Lokal motor | Mätare | Vinkel | Registrerat slag | Gröna bildpunkter vid 18, 44 och 100 % |
| --- | ---: | ---: | --- | --- |
| WebKit 26 | 31,8 % | −6,4° | 31,832 % och −6,356° | 128, 303, 513 |
| Chromium 141 med SwiftShader | 32 % | −6,4° | 31,997 % och −6,356° | 126, 311, 526 |

Under en samtidig inspelning nådde det lokala Chromium-provet femminutersgränsen efter de tre kraftbilderna. Jag körde samma prov separat med oförändrad tidsgräns. Det klarade alla steg på 3,1 minuter. Tiden gäller automatiseringen med programvarurendering på Mac.

[Pixelprovet](../tests/browser/pull.spec.ts) läser 24 × 175 bildpunkter framför startpunkten. Vid full kraft tillkom gula och korallröda markeringar i båda motorerna. [Geometriprovet](../tests/aim.test.ts) granskar stegen på alla nio utslag vid fem skärmstorlekar och tre vinklar. Det testar även vallträff, avstängd hjälp, zoom och att enbart ändrad kraft inte skriver om grafikkortets geometri. [Så fungerar mätaren](WORKSHOP.md#sikta-och-ladda-i-samma-drag).

| Dra | Ladda | Gå vidare |
| --- | --- | --- |
| ![Bollen vid start](screens/1.2/ready.jpg) | ![Ett drag på bollen](screens/1.2/drag.jpg) | ![Knappen Nästa hål och nedräkningen](screens/1.2/next.jpg) |

I bildserien ovan visar mätaren 79,1 % och −1,0°. Jag jämförde avläsningen med kommandot för det enda slaget i Krabi, 79,079 % och −0,999°. Bollen gick i och spelet gick automatiskt vidare till [utslaget i Tylösand med noll slag](screens/1.2/auto-tylosand.jpg).

[Testet av hålbyte](../tests/browser/advance.spec.ts) börjar med en omstart under andra slaget i Krabi. En repris visas innan klockan börjar gå. Spelaren landar på hål 1 med noll slag och kan även välja att stanna kvar, stänga av automatiken, spela igen eller gå vidare direkt. En egen spellista följer sin sparade ordning. [Matchreglerna](../tests/progression.test.ts) håller isär Snabbspel, en avslutad match, provspel och särspel.

Jag kontrollerade dessutom den svenska resultatrutan och dess knappar vid 320 × 568, 568 × 320, 390 × 844, 844 × 390, 1180 × 820 och 1280 × 720 CSS-pixlar. Hela rutan fick plats i alla sex storlekar. [Kontrollen av skärmkanter](../tools/insets.ts) använder åtta simulerade kombinationer av skärmyta och reserverade kanter. I WebKit på Mac gav den 857 kontroller, 68 ersättningar av CSS-värden och noll anmärkningar. Det gick att nå 100 % kraft, dra tillbaka till noll och släppa utan att registrera ett slag vid alla åtta. I varje bild vid fullt drag klarade alla 144 bildpunkter mitt på bollen [färgprovet](../tests/ball-frame.ts).

[Bollen vid fullt drag i stående vy, 390 × 685](screens/1.2/full-390.jpg) · [Liggande vy, 844 × 328](screens/1.2/full-844.jpg). Båda använder grafikläget Låg med 47 CSS-pixlar reserverade vid kortsidan eller kortsidorna.

### Finjustera med musen

I WebKit 26 på Mac, 1 280 × 720, ändrade jag **Inställningar → Styrning → Siktkänslighet** och laddade om inför varje prov. Från utslaget i Krabi drog jag bollen från (640, 511) till (640, 616). Utan att släppa mätte jag sedan vinkeln vid 16 sidolägen, inklusive ett byte av riktning. **Kraften stod på 50,1 % vid alla 64 avläsningar.** Tabellen visar vad som händer när musen förs åt höger och siktet åt vänster. Avstånden är CSS-pixlar från första kontakten.

| Känslighet | 3 px | 4 px | 12 px | 24 px | 48 px |
| --- | ---: | ---: | ---: | ---: | ---: |
| 25 % | 0° | 0° | −0,2° | −0,5° | −1,2° |
| 50 % | 0° | 0° | −0,5° | −1,1° | −2,7° |
| 100 % | 0° | −0,1° | −1,0° | −2,5° | −6,4° |
| 200 % | 0° | −0,2° | −2,1° | −5,8° | −16,3° |

Efter att ha avbrutit draget med noll slag tryckte jag två gånger på högerpil. Sedan drog jag bollen lika långt bakåt med musen och 24 pixlar åt vänster. Vid 100 % känslighet blev den nya utgångsvinkeln 0,4° och slaget 2,9°. Vid alla fyra inställningarna överensstämde det enda registrerade slaget med både vinkel och kraft avrundade till en decimal. [Avläsningar och slagkommandon](measurements/1.2/aim-sensitivity.json) · [Beräkning av vinkeln](../src/input/pull.ts)

### Fri sikt på en kort telefon

I [en bild från Linux](screens/1.2/early-dial.jpg) låg hörnet av kraftpanelen över bollens nederkant. När jag slog på spelhjälpen kunde även texten och pilen under bollen hamna på varandra. Varken kontrollen av knappstorlek eller ett prov av bollens mittpunkt fångade det.

Jag körde det utökade [pekskärmsprovet](../tests/browser/matrix.spec.ts) i WebKit på Mac mot [det äldre bygget](https://github.com/Caripson/NEXTGEN-PUTT/commit/2fc1d95ab924d5bcdb324a02db5ad45d3a19ca64). Det gav utslag vid 320 × 460, 390 × 685 och 414 × 681 med båda styrsätten. Jag flyttade hjälptexten åt sidan, placerade procentsatsen ovanför knapparna på de smalaste panelerna och lämnade mer plats för översikten när webbläsarfönstret är lågt. Det nya bygget klarade samma prov.

| Första slaget före ändringen | Samma hål med ändringen |
| --- | --- |
| [![Pilen och bollen under hjälptexten](screens/1.2/early-hint.jpg)](screens/1.2/early-hint.jpg) | [![Fri boll och pil](screens/1.2/clear-hint.jpg)](screens/1.2/clear-hint.jpg) |
| [![Reglaget till vänster över bollen](screens/1.2/early-left.jpg)](screens/1.2/early-left.jpg) | [![Kraft ovanför plus och minus, fri boll](screens/1.2/clear-left.jpg)](screens/1.2/clear-left.jpg) |

[Kraft och slagknapp till höger, 390 × 685](screens/1.2/clear-dial.jpg) · [Direktdrag med svensk hjälptext](screens/1.2/clear-pull.jpg)

[Kontrollen av sikten](../tests/framing.ts) beräknar nu den projicerade ytterkanten för bollen och en omslutande sfär för koppen. Den tar även hänsyn till ringarna i översikt och toppvy samt tre CSS-pixlars marginal mot kontrollerna. I lågt läge får ett mål utanför bilden ha en riktningspil. [Kameratestet](../tests/camera.test.ts) innehåller det gamla reglagets koordinater och prövar båda sidor av skärmen.

I [ett separat skärmprov](../tools/phone.ts) hämtade jag första slagets kontroller och stilmallar från Snabbspel i båda språken. Jag provade reglerna för pekkontrollerna på en sida utan 3D-vy, med 253 kombinationer av fönsterstorlek och simulerade skärmkanter. Med två språk, två styrsätt och två sidor för reglaget blev det 2 024 layouter per motor. [WebKit](measurements/1.2/phone-webkit.json) och [Chromium](measurements/1.2/phone-chromium.json) klarade vardera 54 648 projektioner, tre kameror för varje utslagsplats. Den rörliga pilen ingår i de separata spelproven med 3D-vyn.

### Drag på riktigt stora banor

På en [128 meter lång testbana](../tests/browser/framing.spec.ts) syntes linjen och skuggan vid 100 % kraft, men den vita bollen försvann i översikt och toppvy. När kameran drogs långt ut hamnade bollen framför kamerans närmaste synliga plan. Nu [anpassas avståndet och skalan](../src/render/ball.ts) så att bollen följer fingret även i de vyerna. Slagets startpunkt i fysiken ligger kvar.

| Tidigt i arbetet | Med bollen inom kamerans synfält |
| --- | --- |
| [![Enbart skugga vid linjens slut](screens/1.2/early-pull-top.jpg)](screens/1.2/early-pull-top.jpg) | [![Vit boll vid 100 procent kraft](screens/1.2/pull-top.jpg)](screens/1.2/pull-top.jpg) |

För båda vyerna kontrollerade jag bilden vid fullt drag och att det gick att avbryta vid noll. [Pixelprovet](../tests/ball-frame.ts) läser 12 × 12 bildpunkter runt den förväntade mittpunkten på bollen i en bild med en pixel per CSS-pixel. Minst 60 % måste vara ljusa och nästan färgneutrala. I det uppackade Pages-bygget på Mac uppmättes 100 % i [översikten](screens/1.2/long-pull-overview.jpg) och 99,3 % i toppvyn. Kontrollen av skärmkanter använder samma metod i åtta skärmstorlekar.

När en så lång bana visas i sin helhet ryms den korta riktlinjen ibland helt innanför markeringsringen. Ringen har därför 20 streck som fylls gradvis runt pilen. Varje streck motsvarar fem procentenheter. Ett pixelprov läser av att alla tre färgerna faktiskt syns på ringen vid full kraft i båda vyerna. I översikten på Mac hittade provet 323 gröna, 123 gula och 76 korallröda bildpunkter. I toppvyn blev det 320, 125 och 77. Under samma drag jämför [musprovet](../tests/browser/pull.spec.ts) de tre färgbågarnas sammanlagda längd med det visade procenttalet medan kraften ökar och minskar. Gå till slagvyn för att se prickarna längs banan.

### Från Krabi till Krabi

Jag körde [Snabbspel genom hela varvet](../tools/quick-tour.ts) i en ny svensk profil på Mac i WebKit 26.0, 390 × 844 CSS-pixlar med pixeltäthet 2. Spelaren startade med ett simulerat tryck. För varje slag drog testprogrammet med musen i sidled för att sikta och sedan bakåt på själva bollen. **Alla nio hål gick i kopp på totalt 14 slag.** Samtliga nio repriser och nedräkningar fick löpa klart utan någon inmatning. Ingen annan knapp behövdes för att komma vidare.

[För varje slag](measurements/1.2/quick-tour.json) jämfördes registrerad kraft med mätaren, utfall med fysikmotorn och antal slag med speljournalen eller resultatrutan. Varje nytt hål fick samma spelare, ett nytt match-id och noll slag. [Granska de nio utslagen](GRAPHICS-1.2.md#nio-utslag-i-stående-format).

| Singapore | Efter två slag | Tillbaka i Krabi |
| --- | --- | --- |
| ![Utslag på taket](screens/1.2/portrait/singapore.jpg) | ![Nästa hål om fem sekunder](screens/1.2/portrait/next-krabi.jpg) | ![Ny boll på bryggan](screens/1.2/portrait/return.jpg) |

I en [andra genomspelning](measurements/1.2/quick-steer.json) använde jag `STEER=1 npx tsx tools/quick-tour.ts` i samma format. På varje slag ändrades vinkeln mer än två grader medan musknappen hölls nere. Mätaren behöll kraften. Slagets vinkel stämde inom 0,051° och kraften inom 0,06 procentenheter. Alla nio gick i kopp på **12 slag** inklusive andraputtar i Madeira, Wadi Rum och Singapore. Spelet bytte hål automatiskt nio gånger. Vindfrön och tidpunkter skiljer sig mellan körningarna.

Testföraren läste den vanliga sparfilen och hämtade förslag på vinkel och kraft från Master. Spelets egna klockor, vindfrön och standardinställningar användes. Resultatet visar en genomspelning och är ingen uppskattning av en nybörjares resultat. Prov med flera samtidiga fingrar redovisas separat.

## Course Studio

- [Bygg med guiden](../tests/browser/lesson.spec.ts) omfattar riktiga placeringar i ritvyn, ångra och gör om, växter, byte av hinder, skärmrotation, export och provspel. [Frihand](../tests/freehand.test.ts) provar bland annat att exportera och läsa in en U-bana och låta Master spela den. [Ändra hela banan](../tests/browser/rework.spec.ts) flyttar ett hinder med den nya vägen efter import och kontrollerar att ändringen går att ångra.
- På [två nivåer](../tests/browser/materials.spec.ts) målas och suddas underlag på en vald våning. [Öprovet](../tests/browser/islands.spec.ts) sätter ut en kust, en höjd och växter på land. [Det här iPad-flödet](../tests/browser/remix.spec.ts) kopierar Krabi, flyttar koppen, lägger till en kvarnport, ändrar vinden, verifierar och exporterar innan nästa person utmanas på samma skärm.
- [Pendelbron](examples/pendelbron.ngputt.json) öppnades på svenska i det statiska bygget. Med vindfrö 2026, −0,6°, 56 % kraft och 1 sekunds väntetid gick bollen i på ett. Kring detta slag gick **31 av 81** i kopp och sex andra stannade inom en meter i [slagkartan](screens/1.2/shot-map.jpg). [Verktyget som återskapar det](../tools/workshop.ts) går via den vanliga editorn och dess beräkning i en Web Worker.
- [Dela länk](../tests/browser/link.spec.ts) öppnar en kopia i en andra isolerad webbläsarprofil. Testerna kontrollerar att en förhandsvisning lämnar biblioteket i fred, att ett sparat hål får egen identitet, att en spellista behåller sin ordning och att man kan återvända från en trasig länk. [Importtesterna](../tests/format.test.ts) och [länkproven](../tests/link.test.ts) täcker även valideringen före lagring.

### En ändring per originalhål

I [nio övningar](REMIX.md) satte jag riktning och kraft i **Slaganalys**, fäste originalspåret, ändrade en enda egenskap via **Lager** och **Egenskaper**, exporterade och öppnade analysen igen. På Mac i WebKit vid 1250 × 780 gav samtliga 18 slag samma utfall i gränssnittet som [samma kommando i Node](../src/editor/study.ts) på respektive geometri. I jämförelsen avläste jag vatten, kopp eller återstående avstånd till två decimaler. För de nio ändrade hålen kontrollerade jag också antal vallningar och total längd till två decimaler.

Alla ändrade filer lästes in utan valideringsanmärkningar. Jag jämförde varje del med det väntade resultatet, ångrade ändringen i editorn, exporterade och jämförde dellistan och villkoren med originalet. [Mätvärden och ändringar](measurements/1.2/remix.json). Provet jämför hur bollen går. Det ger inget verifieringsmärke.

### Ett nytt hål och ett särspel

I telefonformat på Mac (390 × 844 i WebKit) följde jag [tvåmetersputten](STUDIO.md#två-meter-i-krabi-från-tom-bana). Jag placerade startplattan vid origo, valde **Visa hela banan**, satte koppen en fjärdedel av banlängden från bortre kanten och läste ut exporten. Den innehöll en raksträcka, en startplatta och en kopp på samma mittlinje med 2,00 m från bollen. Ett försök där pekaren använde de gamla skärmkoordinaterna utan att anpassa vyn hade placerat koppen utanför filten. Det utkastet kunde exporteras men blev inte spelbart.

| Dra bakåt | Efter provslag | Lokal match | Särspel |
| --- | --- | --- | --- |
| [![30,2 procent](screens/1.2/phone-aim.jpg)](screens/1.2/phone-aim.jpg) | [![Verifierat hål](screens/1.2/phone-back.jpg)](screens/1.2/phone-back.jpg) | [![Båda spelare på ett slag](screens/1.2/phone-tie.jpg)](screens/1.2/phone-tie.jpg) | [![Särspel med en vinnare](screens/1.2/phone-playoff.jpg)](screens/1.2/phone-playoff.jpg) |

Placeringarna gjordes med simulerade tryck. Jag provade både pekardrag på bollen (30,2 %) och förvald kraft (30 %). Båda gav hole-in-one. Därefter provade jag **Utmana en vän** med två människor styrda av testföraren. Båda puttade på ett slag. Särspelet slutade 1–2 och det ordinarie resultatet var fortfarande 1–1. I ytterligare ett försök med förvald kraft valde jag delad seger och revansch. Den nya matchen började på noll slag.

### Delbiblioteket

Jag tryckte på alla 89 delar i [välkomstsidans delbibliotek](screens/1.2/catalogue.jpg) på svenska i WebKit på Mac. För varje del kontrollerade jag namn, valt läge, byggtips, bildens mått, verktygets länk till editorn och att den anvisade källfilen fanns. [Hela listan med länkar och filnamn](measurements/1.2/catalogue-sv.json). I telefonformat fick sökordet *pyramid* [två träffar](screens/1.2/catalogue-search.jpg). När jag valde Pyramidport öppnades [Kristallagunen med rätt del förvald](screens/1.2/catalogue-place.jpg).

Jag placerade sedan alla 89 delar på ett tomt rutnät i Course Studio i [WebKit på svenska](measurements/1.2/catalogue-wk.json) och [Chromium på engelska](measurements/1.2/catalogue-ch.json). Båda körningarna kontrollerade namn, byggtips, bild och placering, växlade till 3D, exporterade och läste in samma fil igen. Efter omladdning innehöll biblioteket två kopior med olika id, identiska villkor och samma 90 delar. Den första startplattan skapar automatiskt en raksträcka under bollen.

Provet använder [spelbygget före välkomstsidans nya genvägar](https://github.com/Caripson/NEXTGEN-PUTT/commit/48b13713656b2c78444cc001ad2972973eeb794a), 1 250 × 780, låg detaljnivå och simulerade tryck på Mac. WebKit körde [det publicerade verktyget](../tools/catalogue.ts). Chromium med SwiftShader körde en tidigare version av verktyget med samma placeringar och kontroller av delarna. Rutnätet prövar verktygen och sparfilerna. Det är ingen spelbar bana.

### Samma kraft med och utan en ny del

Jag öppnade [palmen, pyramidporten och grottan](STUDIO.md#tre-delar-att-provspela) från var sin direktlänk. Vid 390 × 844, 844 × 390 och 1 180 × 820 kunde jag placera delen med ett tryck, läsa tipset i Egenskaper, ångra och göra om. På den större skärmen placerade jag också delarna enligt bygguiden. Alla tre exporter passerade banvalideringen utan anmärkningar. I **Provspela** drog jag bollen bakåt, ändrade riktningen till 1,7° och tillbaka till 0° med oförändrad kraft på 31,8 %. Ett släpp gav ett slag i varje prov.

Ett separat prov jämförde [90 par av slag](measurements/1.2/part-shots.json) med [samma beräkning som i Slaganalys](../src/editor/study.ts). Jag använde vindfrö 2026, kraft 32 %, vinklarna 0°, 1,7°, 12°, 16° och 19° samt sex väntetider från 0 till 2,5 s i steg om en halv sekund. Originalet och kopian hade identiskt väder och samma ursprungliga delar. Jag jämförde alla sparade punkter på respektive spår, inklusive bildsteg, fart och höjd. I tabellen anges avstånd kvar till koppen vid 16° och en sekunds väntetid.

| Tillägg | Helt lika spår av 30 | Före | Efter | Första träffen efter ändringen |
| --- | ---: | ---: | ---: | --- |
| Palm i Kristallagunen | 30 | 6,30 m | 6,30 m | Befintlig stenvägg, Z −2,98 m |
| Pyramidport i Soltemplet | 12 | 6,19 m | 5,22 m | Nya porten, Z −1,68 m |
| Grotta i Havsborgen | 16 | 5,43 m | 5,39 m | Nya grottan, Z −2,64 m |

Jag öppnade även de sex filerna i byggaren och körde 0° och 16° vid en sekunds väntetid. Alla [tolv avlästa avstånd](measurements/1.2/part-ui.json) stämde på centimetern i WebKit. På bilderna visar det lila spåret det raka slaget. Den orange markeringen med siffran 1 visar första vallningen vid 16°. I planvyn kan man följa bollen genom [valvet som syns i spelvyn](screens/1.2/part-cave.jpg).

| Havsborgen före | Havsborgen med grottan |
| --- | --- |
| [![Spåret går förbi glidblocket](screens/1.2/keep-before.jpg)](screens/1.2/keep-before.jpg) | [![Bollen vallar mot grottan](screens/1.2/keep-after.jpg)](screens/1.2/keep-after.jpg) |

### Spela och bygga om exempelhålen

I [34 fönsterstorlekar](measurements/1.2/example-picker.json) testade jag välkomstsidan och exempelfliken i byggaren på svenska och engelska i WebKit och Chromium. Alla 272 vyer klarade kontrollerna. I båda motorerna var minsta fria utrymme under välkomstsidans första innehåll 6 CSS-pixlar. Den rullbara exempellistan var som lägst 140 CSS-pixlar.

I [Bygg bana → Exempel](STUDIO.md#exempelfiler) markerade jag Norrskensbukten, Pendelbron och Lyktorna i Krabi. Då visas [tre hål, par 10](screens/1.2/examples.jpg). [Provet](../tests/browser/examples.spec.ts) lägger också till ett fjärde hål och tar bort det igen. Det jämför delarna, villkoren, ordningen i länken och de sparade hålen i matchen. Jag kontrollerade också att ingen banfil hämtades innan jag valde en åtgärd, att en felaktig fil gick att hämta på nytt och att en avbruten hämtning inte lämnade en kopia i Mina banor.

Jag delade också Norrskensbukten från en svensk WebKit-profil, 390 × 844. I en ny engelsk Chromium-profil, 1 160 × 752, öppnade jag länken, valde **Remix** och ändrade vindens grundstyrka från 3,4 till 1 m/s. Datorn sänkte bollen på två slag. Jag exporterade [den verifierade kopian](screens/1.2/cross-copy.jpg) och läste filen med importören. Den hade eget id, samma 53 delar och bara vindstyrkan ändrad i miljöinställningarna. Den andra länken innehöll de tre hålen ovan och gav [rätt ordning i matchen](measurements/1.2/cross-browser.json). I det här provet registrerades varken konsolfel, anrop till andra servrar eller någon HTTP-begäran med själva bandatan i adressen.

[Exemplet i TypeScript](EXTENDING.md#samma-hål-i-flera-miljöer-med-typescript) återskapade Norrskensbukten byte för byte. [Testet](../tests/bonus.test.ts) jämför alla 53 delar i var och en av de tolv miljöerna. Kommandot `--seed 2026 --shot -0.8 0.59 120` gick i på ett i alla tolv. I Höglandskusten träffade samma slag hindret en halv sekund senare. Två slag via grottan gick i kopp i Höglandskusten, Krabi och Den gömda grottsjön. Vid passagen under valvet mättes full läeffekt och bollen tog tre vallar på det första slaget.

Jag importerade också [en hel runda med samma 53 delar på tre platser](measurements/1.2/three-places.ngputt.json) och spelade den från spellistans kort i WebKit 26 på Mac, 1 180 × 820. Efter importen var den svenska [spelknappen för smal](screens/1.2/aurora-import-before.jpg). Jag gav knappen mer utrymme och ersatte de långa namnen på kortet med [antal hål och totalt par](screens/1.2/aurora-import.jpg). Listan med namn finns i rundbyggaren. I [det nya provet](measurements/1.2/three-places.json) öppnades hålen i rätt ordning. Spelaren fick [2, 1 och 1 slag](screens/1.2/aurora-result.jpg).

### Bygg om ett enda hål i en runda

I ett [Chromium-prov](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52363878014/job/161962504994) visades rätt ordning efter draget men den återställdes inte efter **Ångra**. Jag kunde inte upprepa felet vid tre omkörningar av samma version. På en simulerad telefon, 390 × 685 i Chromium 141 med SwiftShader på Mac, såg jag däremot 950 extra `drawElements`-anrop för bakgrunden under tolv flyttar med ångring. Jag tog bort omritningen vid sortering och autosparande och hindrade pekgreppet från att flytta fokus genom efterföljande mushändelser. I 36 nya försök registrerades exakt en ångring per flytt och noll nya sådana ritanrop. [Hela flödet](../tests/browser/arranger.spec.ts) med omladdning och delning gick igenom tre gånger i rad på Mac.

[Felet återkom på Linux](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52373344072/job/161994966120) trots att bakgrunden låg stilla. Även [nästa körning](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52378367351/job/162012193514) stannade vid samma knapp. I [sex separata försök](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52379113250/job/162014751719) kom nästa tryck 60,9–83,6 ms efter att fingret släppte greppet. Chromium gav knappen **Ångra** både `pointerdown` och `pointerup` men inget `click` i något av de sex försöken.

Jag lät [greppet](../src/ui/OrderRows.tsx) fånga början på pekgesten med en lokal `touchstart`-lyssnare. Övriga delar av raden går att rulla som förut. Vid [omprovet](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52379714744/job/162016822029) var tiden 55,7–77,2 ms. Alla sex försök gav ett klick och rätt ordning. [Händelseföljder och tider](measurements/1.2/playlist-touch.json). Webbläsarprovet kontrollerar nu också att ett enda klick når knappen. I [två nya omgångar på Linux](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52380432945/job/162019267080) klarade Chromium både detta och kontrollen av de svenska korten i en runda med 27 hål. WebKit klarade samma flöden på Mac.

I liggande telefonformat delades ordet Norrskensbukten mitt i namnet. Nu anpassas texten efter kortets egen bredd. Se [före](screens/1.2/round-replace-earlier.jpg) och [efter](screens/1.2/round-replace-wide.jpg) i 568 × 320. Provet kontrollerar att namnet ryms på en rad i sju storlekar. Längre namn på egna hål får ta flera rader.

I [37 olika fönsterstorlekar](measurements/1.2/round-builder.json) granskade jag kortet för en importerad runda, en tom runda, hålordning, lägg till och byt hål. Med svenska och engelska blev det 370 vyer vardera i WebKit och Chromium. Mätskriptet kontrollerade 5 976 knappar per motor. Minsta höjd för den rullbara hållistan var 138 CSS-pixlar och för listan med valbara hål 168. Jag såg inga överlappningar mellan knappar i de uppmätta vyerna.

[Övningen Kust till kust](ROUND.md) började med en tom runda i svensk WebKit 26 på Mac. Jag lade till två original och ett exempel, duplicerade Krabi, flyttade kopian och ändrade bara dess ljus, vind och namn. Sedan ångrade jag hela besöket i editorn, gjorde om det, sparade en länk och jämförde länken med [exporten](../public/examples/kust-till-kust.ngputt.json). Matchinställningarna visade samma ordning, banor och par. Originalet i touren var oförändrat.

| Start i WebKit, 1 180 × 820 | Slag per hål | Totalt | Vad som kontrollerades |
| --- | --- | ---: | --- |
| [Import av exporterad fil](../tests/fixtures/kust-till-kust.json) | 1, 2, 1, 2 | 6 | [Alla sex slag](../tests/arranger.test.ts) gav samma resultat när de kördes om i fysikkärnan med matchens frö. |
| [Direkt till lokal match](measurements/1.2/coast-match.json) | 1, 2, 3, 1 | 7 | Vatten på hål 3 gav en plikt och återställning. Sista hoppet gick i på ett. [Scorekort](screens/1.2/coast-score.jpg) |

I de tre spelproven ovan valde Master riktning och kraft åt testprogrammet. Programmet siktade genom att dra i sidled på banan och drog sedan bakåt i bollen med musen. Spelet valde frön och mätte tidpunkterna. Alla hålbyten skedde automatiskt. Programmet jämförde poängen på varje scorekort med slagloggen.

[Rundbyggarens webbläsarprov](../tests/browser/arranger.spec.ts) öppnar också utkast efter omladdning både i listan och inuti en banändring. De provar byte, delning och återimport, en full runda med 27 hål och båda startrundorna. På en kort surfplatta behövde bilderna ge mer plats åt knapparna. I WebKit låg dessutom en gammal texthöjd kvar efter rotation. De nya proven kontrollerar att alla knappar får plats även vid flera ändringar av fönsterstorlek.

### Samma hopp i två vindar

I [övningen på bryggan](ROUND.md#vad-gör-sidvinden-med-hoppet) ges samma slag på hål 2 och 4 i separata provspel. [Landningsdata](measurements/1.2/coast-wind.json) kommer från [analysen](../src/editor/study.ts) med vindfrö 2026, 1 sekunds väntetid, −1° och 78,4 % kraft. Första kontakten efter hoppet kom i steg 225 i båda fallen. Vid 1,7 m/s och 77° var x −0,090 m. Vid 5 m/s och 90° var x +0,090 m. Skillnaden inkluderar även de 1,4 cm som uppstått före det första steget i luften.

Jag öppnade båda hålen via **Bygg om**, fäste spåret, valde **Slagkarta** och sparade tabellerna för [kvällssol](measurements/1.2/coast-2.csv) och [stjärnfall](measurements/1.2/coast-4.csv) i svensk WebKit 26 på Mac. Alla 162 utfall, antal vallar och klassificeringar stämde med [samma prov i Node](../src/editor/spread.ts). Största absolutskillnaden bland de numeriska fälten var under 10⁻¹³. De 81 slagen per karta är olika kombinationer av riktning och kraft. Andelen träffar motsvarar ingen uppskattning av en spelares chans att sänka bollen.

**Kontroll av ljuset.** Jag upprepade provet på hål 4 med dess egen himmel men samma vindstyrka och riktning som på hål 2. Alla 81 slutlägen och hela det sparade mittspåret blev identiska med hål 2. I gränssnittet jämförde jag även −1° med −3° vid konstant kraft, återgick till ritvyn och kontrollerade att båda banfilerna fortfarande hade sina ursprungliga delar och villkor.

Två av slagen kan kontrolleras från projektets rot. Båda ska gå i koppen. Byt plats på riktningarna om du vill kontrollera att båda då missar.

```sh
npm run holecheck -- public/examples/kust-till-kust.ngputt.json --sv --hole 2 --seed 2026 --shot -1 0.784 120
npm run holecheck -- public/examples/kust-till-kust.ngputt.json --sv --hole 4 --seed 2026 --shot -3 0.784 120
```

### Ett eget hål i galleriet och via länk

Jag följde exemplet [Över ån](EXTENDING.md#prova-med-över-ån) i en separat klon. Slaget från 1.1 gick i kopp även i 1.2. Detta var innan Norrskensbukten tillkom. Jag lade till den exporterade banfilen som ett sjunde bonushål och byggde spelet. [En flagga](screens/1.2/example-flag.jpg) markerade hålet tills jag skapade en [förhandsbild med spelets kamera](screens/1.2/example-card.jpg). I utgåvan kan du öppna Över ån med länken i guiden.

Båda provbyggena startade matchen med Över ån som förval. Den nedladdade filen var identisk med den tillagda filen. **Redigera** gav en [egen kopia](screens/1.2/example-copy.jpg) med nytt id, samtliga 23 delar och samma förhållanden. Vid första försöket under hög belastning dröjde matchvalet längre än provets gräns på 45 sekunder. När WebKit på Mac fick köra för sig tog det 14,7 sekunder från tryck till matchval med flagga och 5,9 sekunder med bild. De två tiderna räcker inte för att avgöra bildens inverkan på laddningstiden.

Jag öppnade samma hål via den 1 040 tecken långa länken i guiden i ett nytt svenskt webbläsarfönster, 390 × 844. Efter förhandsvisningen fanns noll sparade banor i IndexedDB. **Spara en kopia** gav en. Jag öppnade, exporterade och jämförde kopian, öppnade inbjudan igen och startade **Spela hålet**. Det fanns fortfarande bara en kopia. Både exporten och den påbörjade rundan hade samma delar och förhållanden som originalet.

| Inbjudan | Egen kopia | Utslag |
| --- | --- | --- |
| [![Spela eller spara en kopia](screens/1.2/link-invite.jpg)](screens/1.2/link-invite.jpg) | [![Byggaren i stående format](screens/1.2/link-edit.jpg)](screens/1.2/link-edit.jpg) | [![Utslag mot grottan](screens/1.2/link-play.jpg)](screens/1.2/link-play.jpg) |

### Knappar för en delad bana

På en liggande telefon i 568 × 320 nådde inbjudan till en bana bara halvvägs ner på den sista knappraden. Mottagaren behövde rulla för att se hela **Spara en kopia**. Nu står åtgärderna i två kolumner på korta skärmar. När en sparad match skulle ersättas visas varningen före spelknapparna. I [webbläsarprovet](../tests/browser/link.spec.ts) kontrolleras att knapparna i en kort inbjudan syns i sin helhet, att de mäter minst 44 × 44 CSS-pixlar och att rutan ryms både på höjden och bredden.

| Första versionen i Chromium | Två knapprader i WebKit |
| --- | --- |
| [![Nedre knapparna delvis dolda](screens/1.2/invite-early.jpg)](screens/1.2/invite-early.jpg) | [![Spela, skapa match, bygg om och spara](screens/1.2/invite-short.jpg)](screens/1.2/invite-short.jpg) |

I en senare kontroll av en kort spellista i Chromium gick det att rulla två pixlar i 428 × 768 fast alla knappar syntes. I 412 × 741 återstod bara tre pixlar till kortets underkant. Då kunde en del av markeringen för tangentbordsfokus hamna utanför rutan. Nu används två kolumner i stående format upp till och med 800 CSS-pixlars höjd.

Jag lade inbjudans HTML och stilmallar i en separat ram utan 3D-banan och varierade bredd och höjd. I [838 olika storlekar](measurements/1.2/invite-sizes.json) prövade jag två hål och två spellistor på båda språken i båda motorerna. Av de första 6 704 vyerna i Chromium hade 104 mer än en pixels rullmån. Efter ändringen behövde ingen av de 13 408 vyerna i Chromium och WebKit rullas. Det fanns minst elva pixlar kvar under sista knappraden.

Jag upprepade provet i spelet med 3D-banan synlig. I [464 inbjudningar](measurements/1.2/invite.json) med 29 kombinationer av fönsterstorlek och skärmkanter, fyra banval, två språk och två webbläsare fick alla 2 320 knappar plats. Varje knapp mätte minst 44 × 44 CSS-pixlar.

[Svenska med extra utrymme för skärmkanterna](screens/1.2/invite-side.jpg) · [Kust till kust i 320 × 460](screens/1.2/invite-round.jpg). Ett långt eget namn eller flera varningar om pågående spel kan fortfarande kräva rullning.

### En egen modell

Jag testade [exemplet med en pollare](EXTENDING.md#prova-den-färdiga-ändringen) i en separat klon med Över ån tillagt. De sex källfilerna i [patchen](mods/pollare.patch) gav en ny modell, mått, färg och namn med byggtips på båda språken. Efter `npm run courses` innehöll schemat en ny post. Den fulla bildgeneratorn skapade 90 miniatyrer och ändrade även bilden av en ö. Jag lade därför till val av id i [bildverktyget](../tools/previews.ts).

Med `npm run previews -- bollard` fick jag enbart pollaren, 2 202 byte, identisk med bilden från den fulla körningen. De övriga 89 bilderna förblev orörda. Jag provade också två delar med ett upprepat namn, en byggsats och en felstavning. Felstavningen avbröt kommandot utan att skriva någon fil.

Jag öppnade den egna [kopian av Över ån i WebKit](screens/1.2/pollare.jpg), sökte på engelska, läste tipset, placerade pollaren vid bryggan, flyttade den, bytte färg, ångrade och gjorde om. Exporten behöll alla ursprungliga delar och villkor. Det nya föremålet hade vald position och färg. Samma slag med samma frö gick i kopp både före och efter tillägget. Därefter verifierade datorn hålet med ett eget provspel. Inga ändringar behövdes i bollfysiken eller datorspelaren.

I en [ny ren klon av 1.2](https://github.com/Caripson/NEXTGEN-PUTT/commit/83beb331e35229df7fd3f6b284595e26946abfd4) provade jag även patchen utan att lägga till ett nytt hål. Jag körde `npm ci`, kontrollerade och tillämpade patchen, byggde om schemat och skapade enbart pollarens bild. Den stämde byte för byte med den tidigare miniatyren. Den utökade kopian klarade `npm run check` med 261 godkända prov och ett statiskt rotbygge.

### Snabbbygge

`npm run test:builder` läste in och kontrollerade geometrin på **1 296** varianter. Det ger sex banformer × tre längder × tre bredder × 24 kombinationer av plats, spegling, frö och hinder. Därefter spelade Master ett separat urval av 180 hål. Testet använder samma [planerare](../src/ai/planner.ts) och [fysik](../src/simulation/physics.ts) som spelet. [Urvalet finns i källkoden](../tools/build-trials.ts).

| Form | I kopp | Slag inkl. plikt | På ett slag | Flest slag |
| --- | ---: | ---: | ---: | ---: |
| Rak | 30 | 30 | 30 | 1 |
| Vinkel | 30 | 37 | 23 | 2 |
| S-kurva | 30 | 47 | 13 | 2 |
| Hårnål | 30 | 44 | 16 | 2 |
| Hopp | 30 | 30 | 30 | 1 |
| Överfart | 30 | 58 | 2 | 2 |
| **Totalt** | **180** | **246** | **114** | **2** |

Det visar att de här kombinationerna är spelbara för Master. En frihandsbana eller ändrad mall behöver fortfarande ett eget lyckat provspel för att bli verifierad.

## Fysik och datorer

[Tourproven](../tests/tour.test.ts) läser originalen genom importören och spelar [lagrade slagkommandon](../tests/fixtures/tour.json) inom par. Samma slag fungerade efter att sandfickorna ritats om i Tylösand och Wadi Rum. Både vattenhoppet och bryggan i Krabi ingår. Slagen finns bara i testerna.

[Fysikprovet](../tests/physics.test.ts) jämför tre slag i Krabi med renderingsscheman för 30, 60 och 120 bilder per sekund. Varje simulerat tillstånd vid slagets slut jämförs exakt mot referensen, inklusive händelser och tidpunkter. Här gäller noll tolerans i samma JavaScript-motor. Provet mäter hur en fast simulering på 120 steg per sekund beter sig vid olika intervall mellan bilder. [Koppkanten](PHYSICS.md), material, hopp, broar, lä och återställning kontrolleras separat. [Rörliga hinder](../tests/motion.test.ts) jämförs med den geometri som visas i 3D.

`npm run benchmark` körde 1 620 spelare och hål i kombination. Alla sex nivåer fick samma 30 frön på varje original. [Resultatet per hål](AI_RESULTS.md) och [alla försök](ai-trials.csv) gick att återskapa från den rena klonen utan ändringar i filerna.

| Nivå | Snittslag inkl. plikt och maxresultat | Andel i kopp |
| --- | ---: | ---: |
| Rookie | 3,14 | 98,1 % |
| Casual | 2,30 | 99,6 % |
| Club | 2,00 | 100 % |
| Pro | 1,73 | 100 % |
| Expert | 1,51 | 100 % |
| Master | 1,23 | 100 % |

Tylösand ger både Expert och Master 1,00 i snitt. Ett enda slag räcker på det här krönet. På Madeira fick Club 2,03 mot Casuals 2,00, ett slags skillnad på 30 försök. Skillnaden mellan nivåerna är tydligast över hela touren. Båda fick en trea på Madeira. Casual fick också en etta. I Wadi Rum gav bara ett försök skillnaden åt andra hållet, med 11 treor för Casual och 10 för Club. Hela försöksserien innehöll 92 vattenmissar och noll tekniska återställningar.

Jämförelsen använder den fasta sökbudgeten per nivå. I spelet har arbetstråden även en tidsgräns.

### Samma prov på tio banfiler från byggaren

Jag importerade även de tio [fristående exempelfilerna](STUDIO.md#exempelfiler). Varje cell anger snittslag och antal försök som gick i kopp av 30. På sista raden är det 300 försök per nivå.

| Hål | Rookie | Casual | Club | Pro | Expert | Master |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Soltemplet | 1,97 / 30 | 1,83 / 30 | 1,50 / 30 | 1,27 / 30 | 1,00 / 30 | 1,00 / 30 |
| Kristallagunen | 2,07 / 30 | 1,87 / 30 | 1,47 / 30 | 1,27 / 30 | 1,00 / 30 | 1,00 / 30 |
| Havsborgen | 3,00 / 30 | 2,40 / 30 | 1,57 / 30 | 1,23 / 30 | 1,00 / 30 | 1,00 / 30 |
| Faraos vik | 3,87 / 30 | 2,40 / 30 | 2,23 / 30 | 2,07 / 30 | 1,87 / 30 | 1,73 / 30 |
| Returen | 3,10 / 30 | 2,40 / 30 | 2,20 / 30 | 1,83 / 30 | 1,87 / 30 | 1,50 / 30 |
| Lyktorna i Krabi | 5,10 / 26 | 3,27 / 30 | 2,57 / 30 | 2,03 / 30 | 1,90 / 30 | 1,70 / 30 |
| Kvällsputten | 1,83 / 30 | 1,80 / 30 | 1,37 / 30 | 1,13 / 30 | 1,00 / 30 | 1,00 / 30 |
| Pendelbron | 2,43 / 30 | 2,47 / 30 | 1,80 / 30 | 1,70 / 30 | 1,20 / 30 | 1,10 / 30 |
| Lotusdammen | 2,27 / 30 | 2,03 / 30 | 1,87 / 30 | 1,53 / 30 | 1,33 / 30 | 1,03 / 30 |
| Norrskensbukten | 2,83 / 30 | 2,87 / 30 | 1,77 / 30 | 1,70 / 30 | 1,40 / 30 | 1,17 / 30 |
| **Alla tio** | 2,85 / 296 | 2,33 / 300 | 1,83 / 300 | 1,58 / 300 | 1,36 / 300 | 1,22 / 300 |

Jag körde om alla 3 309 slagkommandon från [dessa 1 800 försök](measurements/1.2/studio-ai.json) och jämförde både hålresultat och editorns verifiering. Resultaten stämde i varje fall. 1 796 försök gick i kopp. Fyra Rookie-försök i Lyktorna i Krabi nådde slaggränsen. Serien innehöll 42 vattenmissar och noll tekniska återställningar.

På både Pendelbron och Norrskensbukten behövde Casual totalt ett slag mer än Rookie per hål över de 30 försöken. På Returen behövde Expert ett slag mer än Pro. Ett enda slag räcker för Expert och Master på fyra av de korta mallarna. På Faraos vik skilde det mer än två slag mellan Rookie och Master. Den nya öppningen i Havsborgen ändrade 27 av de 180 resultaten jämfört med [motsvarande prov i 1.1](measurements/1.1/studio-ai.json). Totalsumman ändrades från 305 till 306.

Så här går det att återskapa hela serien. För ett enstaka försök används fältet `holecheck` i mätfilen enligt [modulguiden](EXTENDING.md).

```sh
npm run benchmark -- public/examples/temple.ngputt.json public/examples/lagoon.ngputt.json public/examples/keep.ngputt.json docs/examples/faraos-vik.ngputt.json docs/examples/returen.ngputt.json docs/examples/lyktorna.ngputt.json docs/examples/putten.ngputt.json docs/examples/pendelbron.ngputt.json docs/examples/lotusdammen.ngputt.json docs/examples/norrskensbukten.ngputt.json --sv
```

## Äldre sparfiler

[Uppgraderingsprovet](../tools/upgrade.ts) öppnade de publicerade rotbyggena från [1.0](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.0.0) och [1.1](https://github.com/Caripson/NEXTGEN-PUTT/releases/tag/v1.1.0), ett i taget. I varje version byggdes och verifierades ett eget hål, en repris sparades som favorit och ett slag påbörjades i en match med två människor och Master. Sedan byttes de statiska filerna på samma webbadress. Efter det första provet på [bygget före justeringen av första bildrutan](https://github.com/Caripson/NEXTGEN-PUTT/commit/6298ea124f7a9489e3f49b6c29255418228103f8) upprepade jag hela testet i [bygget med den nya kraftmätaren](https://github.com/Caripson/NEXTGEN-PUTT/commit/65d7a77e42b9e3487d9c17d3e44b0b16d4217ec6). Tabellen visar den sista serien i [utgåvans spelbygge](https://github.com/Caripson/NEXTGEN-PUTT/commit/cac80bf8adb9a0a4e570966d9b4153aedbff9511) med [separata kontroller av bibliotek och byggare](https://github.com/Caripson/NEXTGEN-PUTT/commit/b5e49ccc7acc14a94cbfbad80664753311b3571b).

| Webbläsare på Mac | 1.0 → 1.2 | 1.1 → 1.2 |
| --- | --- | --- |
| WebKit 26.0 | Godkänt | Godkänt |
| Chromium 141.0.7390.37 med SwiftShader | Godkänt | Godkänt |

Alla fyra körningarna gav exakt ett bokfört slag vid återupptagning och sedan ett slag för var och en av de tre spelarna på det korta testhålet. Hålets exporterade innehåll var identiskt. Favoriten gick att se och upprepa i **Slå det där!**. Byte av webbläsare, webbplats eller enhet kräver fortfarande export av egna banor.

### Tiden för att öppna en verifierad bana

I [bygget före den sista justeringen av delningsrutan](https://github.com/Caripson/NEXTGEN-PUTT/commit/fdda198af26cc2fc42a11e86b832d6f75a558c4c) avbröts ett lokalt uppgraderingsprov av Chromium från 1.1. Efter att matchen återupptagits och scorekortet visat rätt antal slag öppnade provet en tidigare verifierad bana. Efter tio sekunder hittade det ännu ingen knapp för verifiering i byggaren.

Jag upprepade övergången tre gånger per motor med en observatör i sidan. Provet började i spelets 1.1-version med ett nybyggt hål, ett godkänt provspel och en export. Jag bytte sedan de statiska filerna på samma adress. För varje försök mätte jag dels från trycket på Course Studio till synlig status på bankortet, dels från trycket på det kortet till status i redigeraren. Bankortet och redigeraren visade **Verified** i alla sex fallen och exporterad bandata var identisk med den från 1.1.

| Motor, 1 152 × 740, Låg | Till verifierat bankort, ms | Från tryck på hålet till öppnad editor, ms |
| --- | ---: | ---: |
| [WebKit](measurements/1.2/upgrade-webkit.json) | 364, 530, 487 | 638, 764, 682 |
| [Chromium med SwiftShader](measurements/1.2/upgrade-chromium.json) | 358, 357, 359 | 7 831, 16 891, 11 409 |

I två Chromiumförsök överskred alltså tiden för att öppna redigeraren tio sekunder. I det längsta försöket gick 12 834 av 16 891 ms mellan 61 och 90 % i [laddningen av 3D-vyn](../src/render/world.ts), som inkluderar väntan på nästa bild, miljöbygge och scenbyte. Vid det laget var banan och dess verifiering redan lästa. Mätningen isolerar inte grafikkortstid. Webbläsarprov för andra fönster pågick samtidigt på datorn.

[Uppgraderingsprovet](../tools/upgrade.ts) kontrollerar nu verifieringen på bankortet före öppning och väntar på byggarens rityta med den vanliga gränsen för sidans kontroller. Därefter kräver provet rätt namn och verifieringsstatus i redigeraren. Tidsgränsen för statuskontrollen är fortfarande tio sekunder.

## Grafik och första bild

Skärmbilderna i [banguiden](TOUR.md) är tagna i WebKit på Mac. Jag granskade även översikt och toppvy, skärmarnas mått i spel och den svenska välkomstsidan med alla nio motiv i 1280 × 720 och 390 × 844. Den svenska genomgången använder samma sätt att bygga och slå som spelet. Den är inspelad i 30 steg per sekund med styrd klocka och utelämnar en del laddning mellan exemplen.

I [en bild från GitHub](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52292389200) syntes knapparna på blå bakgrund före Krabi. Det gick att återskapa ordningsfelet lokalt. Laddningsbilden får nu ligga kvar medan den första riktiga vyn ritas. [Startprovet](../tests/browser/smoke.spec.ts) kräver en rituppdatering till skärmens buffert och ett nytt bildanrop innan Snabbspel går att trycka på. [Bildprovet](../tools/gallery.ts) läser av himlen och bryggan i en faktisk skärmbild av menyn. Det kräver en ljushetsskillnad på minst 40 på skalan 0–255 när yttersta procenten i vardera änden har tagits bort.

I [omprovet på Linux](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52296543789) blev den uppmätta skillnaden **205,5**. I [den nya körningen med pennan på välkomstsidan](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52308602137/job/161773191563) var skillnaden 205,75. I [provet efter knappändringen](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52314760241/job/161794059175) blev resultatet 205,5. Samma jobb gjorde 817 kontroller av skärmkanter utan anmärkningar.

| Knapp före första färdiga bilden | Menyn efter ändringen |
| --- | --- |
| [![Enbart knappar och bakgrund](screens/1.2/menu-linux-early.jpg)](screens/1.2/menu-linux-early.jpg) | [![Bollen, bryggan och knapparna](screens/1.2/menu-linux.jpg)](screens/1.2/menu-linux.jpg) |

### Spelbar första bild vid banbyte

I [den tidigare granskningen](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52325363548/job/161830355973) visade en bild utslaget på hål 9 samtidigt som reglagen och texten för hål 5 redan syntes. Jag upprepade övergången i WebKit på Mac. När reglagen dök upp hade ingen bild av den nya banan skickats till skärmens ritbuffert. Nu väntar spelet med att visa reglagen tills den nya kameran har ritat sin vy och webbläsaren fått visa den.

| Text om Madeira över bryggan i Krabi | Banans kurva och flaggan på hål 5 |
| --- | --- |
| [![För tidigt visade reglage](screens/1.2/early-madeira.jpg)](screens/1.2/early-madeira.jpg) | [![Rätt bana bakom reglagen](screens/1.2/ready-madeira.jpg)](screens/1.2/ready-madeira.jpg) |

[Webbläsarprovet](../tests/browser/presentation.spec.ts) kontrollerar redan vid första ändringen av gränssnittet att den nya banan har ritats och att ett anrop för nästa bild har hunnit köras. Galleriet väntar också på fyra bildrutor innan det sparar jämförelsebilder.

### Växling från ritning till 3D

I samma Linuxprov [visade bilden efter tryck på 3D fortfarande ritvyn](screens/1.2/studio-linux-early.jpg). Galleriverktyget väntar nu på att 3D ska markeras som aktivt och på fyra nya bildanrop. [Kontrollen av de sparade bilderna](../tools/studio-frames.ts) jämför ett utsnitt mitt på banan i 64 × 48 punkter. Minst 10 % av punkterna behöver skilja sig åt med 24 steg av 255 i någon färgkanal.

Den för tidigt tagna bilden gav 2,6 %. Efter ändringen gav WebKit på Mac 97,5 % och [WebKit på Linux](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52319533211/job/161810426569) 97,6 %. Jag granskade även [den nya bilden](screens/1.2/studio-linux.jpg) med bryggan, öarna och fästpunkterna i 3D. Värdena mäter förändringen mellan två bilder. De säger inget om bildfrekvens.

Jag jämförde också 242 par av bilder från Chromium och WebKit i [körningen före ändringen av inbjudan](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52380860421). Störst genomsnittlig färgskillnad uppstod vid återgång till ritläget efter provspel av en ombyggd kurva. I bilden från WebKit låg de nya handtagen över [den tidigare 3D-vyn](screens/1.2/rework-switch.jpg). Vid tre omprov på Mac var medelfärgen i ett fält på 160 × 500 pixlar till vänster om ön densamma direkt efter trycket, fyra bildanrop senare och ytterligare en halv sekund senare. [Provet](../tests/browser/rework.spec.ts) väntar nu in rätt läge och fyra bildanrop före varje bild. Då syns [ritningen med rutnätet](screens/1.2/rework-ready.jpg).

### Fotografering i Course Studio

Jag öppnade Krabi i den svenska byggaren i WebKit på Mac med Hög grafik. Jag pausade klockan, valde alla fem himlarna och använde bildknappen för varje val. Sedan sänkte jag kameran med ett 80 pixlar långt drag uppåt och provade alla fem igen vid 0,46 sekunder. Alla tio filer gick att läsa som PNG i 1060 × 630. När jag avbröt efter varje serie och exporterade hålet var innehållet identiskt med starten.

[Se fyra av bilderna och ta en själv](WORKSHOP.md#ta-en-egen-bild-av-banan). Vid den första tidpunkten syntes ingen meteor. Stjärnfall och månsken gav då samma bild med den valda månfasen. I den andra serien syntes ett spår till höger om palmen. Vyerna visar hur kamerahöjd och tidpunkt påverkar resultatet.

### Skydd för boll och kopp

Vid granskningen av Över ån upptäckte jag att ett stort [blomblad vid siktlinjen](screens/1.2/petal-early.jpg) kunde bli kvar i läget **Minskad rörelse**. Kyoto använder nu samma [vädersystem](../src/render/weather.ts) som valet av blomblad i byggaren. Bladen har en [vikt yta med en skåra i spetsen](../src/render/objects/petal.ts), rör sig i tre dimensioner och blir högst 5,7 cm långa. På en sparad Kyoto-bana anpassas mängden till växtligheten när vädret är klart eller disigt.

[Provet i WebGL](../tools/sightlines.ts) använder en svart ritbuffert på 384 × 384 pixlar. Jag lät ett blad synas fritt i bilden, flyttade siktlinjerna för boll och kopp över bladet, provade en närbild och slog på minskad rörelse. Samma fem fall kördes för Kyotos grundläge, egna blomblad, regn, snö och eldflugor. I de fria bilderna syntes samtliga effekter. Det fria bladet täckte 40 pixlar i WebKit och 42 i Chromium. I de övriga fyra fallen för varje effekt målades noll pixlar i båda motorerna. [Alla 50 mätvärden](measurements/1.2/sightlines.json).

Jag öppnade därefter samma banfil från länken i guiden i två nya WebKit-fönster, 1 180 × 820 med **Mellan**. Jag tog tre bilder per läge vid utslaget. Bollen och riktlinjen var fria i båda lägena och felen uteblev.

| Före ändringen | [Efter ändringen](https://github.com/Caripson/NEXTGEN-PUTT/commit/ce13e41411c07c1e1994235e7dbae69626abde62) | Med minskad rörelse |
| --- | --- | --- |
| [![Stort kronblad framför bryggan](screens/1.2/petal-early.jpg)](screens/1.2/petal-early.jpg) | [![Fri sikt mot grottan](screens/1.2/example-play.jpg)](screens/1.2/example-play.jpg) | [![Inga blad stannade framför bollen](screens/1.2/petal-reduced.jpg)](screens/1.2/petal-reduced.jpg) |

### Tre kameror på egna banor

[Bildkontrollen](../tools/gallery.ts) läser en fil, importerar varje hål i ordning via byggaren och startar spelet. Den projicerar boll och kopp från banfilen mot den uppmätta platsen för varje knapp. För en kopp utanför bilden i slagvyn krävs en synlig riktningsmarkering. Jag lade även en [kontrollruta över hela utsnittet](../tests/camera.test.ts) i ett separat prov. Då rapporterades båda markörerna som täckta i samtliga tre kameror.

I WebKit på Mac provade jag [en raksträcka på 128 m i varje miljö](measurements/1.2/long-cameras.ngputt.json) i 840 × 550, med Låg och engelska. Alla 36 kameravyer klarade kontrollen. Jag granskade även [bilderna före och efter ändringarna](GRAPHICS-1.2.md#när-du-zoomar-ut-från-din-egen-bana). I tidigare bilder syntes en rak kant i sanden och vitt skum utanför stranden. Nu följer vågorna sandens skärning med havsytan. Vattnet behåller platsens färg även rakt uppifrån.

I svensk stående vy med 390 × 844, Auto och vänsterreglage testade jag alla sju bonushålen, tre byggmallar, [Coral inlet](measurements/1.2/coral-inlet.ngputt.json) och [Över ån](measurements/1.2/min-bana.ngputt.json). De 36 vyerna klarade kontrollen. [Norrskensbukten](GRAPHICS-1.2.md#två-vägar-på-en-liten-skärm) provades även i 1 080 × 645 med Hög. Två ytterligare hål med samma namn och olika par fick olika bilder och filnamn. Ett tomt utkast utan start och kopp avvisades. [Kör bildkontrollen med en egen fil](PUBLISHING.md#check-your-own-course-in-all-three-cameras).

| [Utslag](screens/1.2/custom-shot.jpg) | [Översikt](screens/1.2/custom-overview.jpg) | [Toppvy](screens/1.2/custom-top.jpg) |
| --- | --- | --- |
| [![Byggarens elva utslag](screens/1.2/custom-shot.jpg)](screens/1.2/custom-shot.jpg) | [![Elva översikter](screens/1.2/custom-overview.jpg)](screens/1.2/custom-overview.jpg) | [![Elva hål uppifrån](screens/1.2/custom-top.jpg)](screens/1.2/custom-top.jpg) |

### Från förhandsvisning till match

När spelaren tar emot en banlänk och startar en match kan samma hål visas i inbjudan, vid spelarvalet och vid utslaget. Jag mätte anrop till `deleteBuffer` på spelets WebGL-yta i [ett webbläsarprov](../tests/browser/examples.spec.ts). Jag körde samma prov i WebKit på Mac före och efter ändringen. Före ändringen gav de två sista stegen lika många borttagna buffertar som två fullständiga banbyten.

| Byte i gränssnittet | Före | Efter |
| --- | ---: | ---: |
| Norrskensbukten → Pendelbron | 449 | 449 |
| Tillbaka till Norrskensbukten | 418 | 418 |
| Inbjudan → spelarval | 449 | 0 |
| Spelarval → första slaget | 449 | 0 |

[Spelet](../src/game.ts) återanvänder bara en oförändrad förhandsvisning från inbjudan eller spelarvalet. [3D-vyn](../src/render/world.ts) kontrollerar att både det kompilerade banobjektet och flaggnumret stämmer. Det räcker inte med samma namn eller id. Den nya kamerabilden måste fortfarande visas innan det går att slå. Antalet borttagna buffertar är ett mått på om scenen byggts om. Det är ingen uppskattning av minnesstorlek eller tidsbesparing.

I det separata provet av en [delad spellista](screens/1.2/cross-invite.jpg) med Chromium och SwiftShader på Mac hann ett tidigare bygge inte visa slagräknaren inom 55 sekunder. Vid en upprepning med extra diagnostik tog det 82,8 s inklusive en skärmbild under väntan. Efter ändringen tog det [9,9 s till spelarvalet och 2,5 s till slagräknaren](measurements/1.2/cross-browser.json), räknat från att respektive tryck i Playwright var klart. [Första slagvyn](screens/1.2/cross-play.jpg) visade rätt hål och noll slag. Vinden i den här matchen följer den ursprungliga spellistan med vindbyar. Testdatorns belastning varierade och mätningarna omfattar varken tiden för själva trycken eller hämtningen av den första sidan.

### Resurser vid banbyte

Under ett lokalt [prov av en Krabi-kopia](../tests/browser/remix.spec.ts) i [ett tidigare spelbygge](https://github.com/Caripson/NEXTGEN-PUTT/commit/88914284c790c2acb2ac9db23fc7f4b5e739d8e2) gick turen över till rätt spelare, men WebKit på Mac rapporterade tre `INVALID_OPERATION` med för liten vertexbuffert. Provet underkändes. Jag upprepade samma flöde två gånger i det bygget och tre gånger i [bygget med sidstyrning](https://github.com/Caripson/NEXTGEN-PUTT/commit/24ff4bb3b6519de6a11335cfd2697312c95744c1) med extra kontroll av buffertstorlekar, index och antal instanser vid ritanrop. Inga nya fel eller för korta buffertar uppmättes.

I [tre ytterligare prov av utgåvan](measurements/1.2/krabi-buffers.json) flyttade jag koppen, satte in en kvarnport före hoppet, ändrade vinden och lät Master provspela. Jag exporterade den verifierade banan, startade en match för två och kontrollerade överlämningen. Vid 1 024 × 768 och Låg i WebKit på Mac räknade mätkoden 110 135 ritanrop och kontrollerade 546 734 aktiva attribut mot buffertarnas längd. I 82 906 anrop användes index. Inget av dem saknade en känd indexbuffert och inga läsningar låg utanför gränsen. Orsaken till den enstaka avvikelsen är oklar. Det är ett särskilt fall att följa upp i Safari på fysisk hårdvara.

I [den sista körningen på Linux](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52394815548/job/162068201653) gav menybilden en ljushetsskillnad på 203,75. Vid växling till 3D ändrades 97,8 % av de uppmätta punkterna i byggaren. Alla 857 kontroller av pekytor och skärmkanter klarades med 76 ersättningar av CSS-värden. Vid fullt drag klarade alla 144 punkterna på bollen färgprovet i alla åtta storlekar. Mätningarna i tabellen kommer från samma körning.

[WebGL-provet](../tools/resources.ts) räknar anrop som skapar och tar bort grafikobjekt för spelets huvudvy. WebKit på Linux visade alla nio banor i ordning fyra gånger per kvalitetsnivå vid 960 × 600. Vid varje stopp räknades även de objekt som hörde till tidigare vyer men fortfarande fanns kvar. Rörliga båtar kan exempelvis göra att nya buffertar behövs vid olika tidpunkter.

| Kvalitet och mätdata | Flest samtidiga buffertar | Flest texturer | Flest program | Objekt kvar från tidigare vyer efter varje varv |
| --- | ---: | ---: | ---: | --- |
| [Låg](measurements/1.2/webgl-low.json) | 263 | 22 | 37 | 37, 37, 37, 37 |
| [Mellan](measurements/1.2/webgl-medium.json) | 396 | 27 | 49 | 53, 53, 53, 53 |
| [Hög](measurements/1.2/webgl-high.json) | 401 | 28 | 54 | 53, 53, 53, 53 |

På varv tre och fyra låg antalet kvarvarande objekt av varje typ på eller under värdet för samma plats på varv två. Delade program, ljus och material återanvänds. Provet räknar objekt och kan inte ange deras storlek i grafikminnet.

## Bildtider

**Utrustning.** WebKit 26.0 från Playwright på iMac 17,1 med macOS 13.7.8, Intel Core i5-6500 3,2 GHz, 32 GB RAM och AMD Radeon R9 M390 med 2 GB. Systeminformationen anger grafikkortet. WebKit rapporterar `Apple GPU`. Mätningarna använder den statiska produkten på en lokal HTTP-server.

**Metod.** [Verktyget](../tools/performance.ts) mäter intervall mellan `requestAnimationFrame`-anrop. Antalet bilder per sekund är 1 000 dividerat med medelintervallet i millisekunder. p95 anger hur lång tid 95 % av intervallen som mest tog. Skärmens uppdatering och arbete i andra program kan påverka resultatet. Siffrorna visar hur ofta webbläsaren anropade spelet. De mäter varken grafikkortets egen tid eller fördröjningen från finger till skärm.

**Belastning.** På den här datorn varierade macOS rapporterade processorgräns. Med [1.1 och hög belastning](measurements/1.2/baseline-1.1-busy.json) gav de 18 tourmomenten 18,79–39,26 bilder/s. [Samma 1.1-bygge med lägre belastning](measurements/1.2/baseline-1.1-tour.json) gav 59,63–60,11. Båda kördes i Auto vid 1280 × 720. Små skillnader mellan mätningar räcker därför inte för att avgöra vilken version som är snabbast.

### Sikta och ladda i utgåvan

I [Krabi-provet](../tools/steering.ts) tryckte Playwright ned musknappen på bollen. Webbsidan skickade sedan en pekarrörelse per bild direkt till spelets 3D-vy, så att anropen mellan testprogrammet och webbläsaren inte behövde hinna med i varje bild. Jag mätte fyra moment i samma drag. Först låg musen stilla med bollen tillbakadragen. Sedan ändrades kraften, vinkeln och till sist båda samtidigt. I sidled flyttades musen upp till 65 CSS-pixlar från utgångsläget åt varje håll. Escape avbröt draget med noll slag.

Tabellen visar medeltid mellan bildanrop för alla fyra momenten, följd av bildfrekvens, p95 och antal långa intervall när både kraft och vinkel ändrades. Varje mätvärde bygger på 180 intervall efter 25 inledande bildanrop. De två smalare fönstren använder emulerade bildpunktsförhållanden på samma iMac.

| CSS-pixlar / täthet | Grafik | Still, ms | Ändra kraft, ms | Ändra vinkel, ms | Ändra båda, ms | Båda, bilder/s | Båda p95, ms | Båda över 34 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [1280 × 720 / 1](measurements/1.2/s12-drag-auto.json) | Auto | 16,66 | 16,66 | 16,67 | 18,84 | 53,07 | 32,0 | 8 |
| [1280 × 720 / 1](measurements/1.2/s12-drag-high.json) | Hög | 17,04 | 19,92 | 17,97 | 17,55 | 56,98 | 20,0 | 1 |
| [390 × 844 / 3](measurements/1.2/s12-drag-phone.json) | Auto | 16,67 | 16,67 | 17,24 | 18,22 | 54,88 | 25,0 | 7 |
| [820 × 1180 / 2](measurements/1.2/s12-drag-tablet.json) | Auto | 16,68 | 16,66 | 16,94 | 16,77 | 59,64 | 19,0 | 1 |

I 2 880 av 2 880 intervall registrerade provet minst en rensning av färgbufferten i 3D-vyn. Av intervallen var 29 längre än 34 ms. Det längsta, 110 ms, inträffade i Hög när bara kraften ändrades. Vid 1 280 × 720 i Auto låg kraften på 48,7 % medan vinkeln växlade mellan −9,7° och 9,7°. När både musens höjd och sidoläge ändrades i samma fönster gick kraften från 13,3 till 94 %. Ritytans mått var samma i början och slutet av varje moment.

För att upprepa den första raden, kör `STEER=1 SAMPLES=180 DETAIL=auto npm run perf` mot [en lokal förhandsvisning](PUBLISHING.md). Lägg till `WIDTH=390 HEIGHT=844 DPR=3` för att upprepa den tredje.

### Längre drag med samma utslag

Jag upprepade provet med `SAMPLES=540` när systembelastningen sjunkit. Varje moment varar då ungefär nio sekunder. Pekaren gör lika många svängar över skärmen som i det korta provet, vilket ger mindre rörelser mellan bildrutorna.

| CSS-pixlar / täthet | Grafik | Still, ms | Ändra kraft, ms | Ändra vinkel, ms | Ändra båda, ms | Båda, bilder/s | Båda p95, ms | Båda över 34 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [1280 × 720 / 1](measurements/1.2/fins12-drag-auto.json) | Auto | 16,67 | 16,67 | 16,79 | 16,67 | 60,00 | 18,0 | 0 |
| [1280 × 720 / 1](measurements/1.2/fins12-drag-high.json) | Hög | 16,76 | 16,79 | 16,67 | 16,67 | 59,98 | 18,0 | 0 |
| [390 × 844 / 3](measurements/1.2/fins12-drag-phone.json) | Auto | 16,85 | 16,67 | 16,76 | 16,73 | 59,77 | 18,0 | 2 |
| [820 × 1180 / 2](measurements/1.2/fins12-drag-tablet.json) | Auto | 16,67 | 16,67 | 16,67 | 16,89 | 59,22 | 18,0 | 1 |

Spelet behöll pekarkontakten genom hela draget. Varje prov slutade med noll slag. Alla 8 640 intervall innehöll minst en rensning av färgbufferten. Tio intervall tog över 34 ms. Det längsta, 126 ms, inträffade när både riktning och kraft ändrades i surfplatteformat. I samma moment vid 1 280 × 720 var det längsta intervallet 21 ms i Auto och 25 ms i Hög.

Minutvärdet för systembelastningen låg mellan 3,18 och 4,93 runt de fyra längre dragen och mellan 5,59 och 35,26 runt de fyra kortare. Processorgränsen låg mellan 88 och 100 % respektive 75 och 100 %. Det går inte att avgöra hur stor del av skillnaden som beror på belastningen och hur stor del som kommer av rörelsetakten. Mätningarna använder samma spelkod och samma vinkel- och kraftintervall i båda serierna.

### Hel tour och två egna banor i utgåvan

Jag mätte de nio hålen under siktning och putt, först i ett datorfönster, sedan i telefon- och surfplatteformat. För Pendelbron och Norrskensbukten tillkom spel och arbete i Course Studio. Varje rad nedan avser alla uppmätta intervall i samma prov. Spannet visar det lägsta och högsta snittet för enskilda moment.

| Prov | CSS-pixlar / täthet | Grafik | Intervall | Bilder/s per moment | Hela provet, bilder/s | Medel, ms | p95, ms | p99, ms | Längst, ms | Över 34 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Touren](measurements/1.2/s12-auto.json) | 1280 × 720 / 1 | Auto | 2 945 | 58,31–60,22 | 59,69 | 16,75 | 19 | 23 | 45 | 5 |
| [Touren](measurements/1.2/s12-high.json) | 1280 × 720 / 1 | Hög | 2 811 | 42,20–60,03 | 56,23 | 17,79 | 22 | 42 | 154 | 45 |
| [Touren](measurements/1.2/s12-phone.json) | 390 × 844 / 3 | Auto | 2 918 | 52,29–60,03 | 58,64 | 17,05 | 18 | 30 | 205 | 24 |
| [Touren](measurements/1.2/s12-tablet.json) | 820 × 1180 / 2 | Auto | 2 913 | 53,98–60,11 | 59,00 | 16,95 | 18 | 27 | 127 | 17 |
| [Pendelbron](measurements/1.2/s12-bridge-auto.json) | 1280 × 720 / 1 | Auto | 952 | 59,77–60,01 | 59,92 | 16,69 | 19 | 20 | 36 | 1 |
| [Norrskensbukten](measurements/1.2/s12-aurora.json) | 1280 × 720 / 1 | Auto | 902 | 59,68–60,03 | 59,90 | 16,69 | 25 | 26 | 30 | 0 |

I normalfönstret var siktningen i Krabi lägst i Auto med 58,31 bilder/s. I Hög sjönk putten i Kinderdijk till 42,20 bilder/s och hade p95 på 55 ms. I telefonformatet förekom ett intervall på 205 ms i Stockholm. Telefon- och surfplatteformaten var emulerade på samma dator som de två första proven.

De sex serierna kördes i tabellens ordning. Vid start och efter varje serie gick minutvärdet för systembelastningen från 24,62 via 48,33, 178,96, 40,16, 13,12 och 8,93 till 5,90. Systemets rapporterade processorgräns var vid samma avläsningar 75, 80, 72, 91, 91, 100 och 100 %. Det varierade alltså hur mycket arbete andra processer utförde samtidigt med spelet.

För att upprepa de två sista raderna, kör `COURSE=docs/examples/pendelbron.ngputt.json PAN=1 DETAIL=auto SAMPLES=140 npm run perf` och byt sedan filnamn till `norrskensbukten.ngputt.json`. Verktyget mäter ritläge, panorering, inspektion i 3D, rotation, siktning och putt. Banbyten ingår inte i tabellen.

### Upprepning i omvänd ordning

Vid lägre systembelastning körde jag först Hög och sedan Auto. Spelbygge, dator, turordning på hålen och provslag var desamma. Under Hög steg minutvärdet från 3,18 till 4,44 och processorgränsen gick från 100 till 94 %. Vid Auto steg belastningsvärdet från 4,44 till 10,45 och processorgränsen sjönk från 91 till 44 %.

| Prov | CSS-pixlar / täthet | Grafik | Intervall | Bilder/s per moment | Hela provet, bilder/s | Medel, ms | p95, ms | p99, ms | Längst, ms | Över 34 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Touren](measurements/1.2/fins12-high.json) | 1280 × 720 / 1 | Hög | 2 934 | 57,41–60,23 | 59,65 | 16,77 | 19 | 21 | 127 | 6 |
| [Touren](measurements/1.2/fins12-auto.json) | 1280 × 720 / 1 | Auto | 2 941 | 57,66–60,06 | 59,34 | 16,85 | 20 | 28 | 89 | 11 |

Under Hög uppmättes 60,23 bilder/s vid den nya putten i Kinderdijk, jämfört med 42,20 i första serien. Medelvärdena för hela touren döljer enstaka hack. Ett intervall i Singapore tog 127 ms under omprovet i Hög och ett i Kyoto tog 89 ms i Auto.

### Touren före exempelfliken

På [spelbygget före exempelfliken](https://github.com/Caripson/NEXTGEN-PUTT/commit/df28cccb552599562a197aa9d065750cbae196d1) mätte jag först Auto och sedan Hög vid 1 280 × 720, pixeltäthet 1. Varje serie innehåller arton moment, siktning och en putt med 32 % kraft på varje hål. Tid för att byta hål ingår inte. Tabellen visar både spannet av momentens medelvärden och resultatet när alla uppmätta intervall läggs ihop. p95 och p99 gäller också alla intervall i respektive serie.

| Prov | Grafik | Intervall | Bilder/s per moment | Snitt för hela provet, bilder/s | Medel, ms | p95, ms | p99, ms | Längst, ms | Över 34 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Touren](measurements/1.2/j12-auto.json) | Auto | 2 960 | 59,83–60,03 | 59,99 | 16,67 | 18 | 19 | 29 | 0 |
| [Touren](measurements/1.2/j12-high.json) | Hög | 2 871 | 54,75–60,24 | 59,24 | 16,88 | 19 | 24 | 77 | 9 |

Ritytan för 3D var 1 280 × 720 i början och slutet av alla 36 moment. I Auto hade siktningen i Stockholm lägst uppmätt snitt med 59,83 bilder/s. I Hög var det putten i Kyoto med 54,75 bilder/s och p95 på 22 ms. Minutvärdet för systembelastningen gick från 13,51 till 5,37 vid Auto och från 5,10 till 26,83 vid Hög. Processorgränsen var 100 % före och efter Auto och sjönk från 100 till 77 % under Hög. Testerna kördes i följd på samma dator.

Kör `TOUR=1 DETAIL=auto SAMPLES=140 npm run perf` mot [en lokal förhandsvisning](PUBLISHING.md). Ändra `auto` till `high` för att upprepa den andra serien.

### Telefon- och surfplatteformat på iMac

Samma arton moment kördes i Auto med stående vy och emulerad pixeltäthet (DPR). WebKit använde iMacens grafikkort i båda fallen.

| Prov | CSS-pixlar / DPR | Intervall | Bilder/s per moment | Snitt för hela provet, bilder/s | Medel, ms | p95, ms | p99, ms | Längst, ms | Över 34 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Touren](measurements/1.2/j12-phone.json) | 390 × 844 / 3 | 2 882 | 58,48–60,01 | 59,48 | 16,81 | 19 | 25 | 75 | 15 |
| [Touren](measurements/1.2/j12-tablet.json) | 820 × 1180 / 2 | 2 939 | 58,24–60,06 | 59,61 | 16,78 | 18 | 23 | 69 | 13 |

Auto ritade 3D-vyn i 538 × 1 164 respektive 1 131 × 1 628 bildpunkter vid samtliga 36 avläsningar i varje serie. Lägst snitt i telefonformat fick putten i Krabi. I surfplatteformat blev det putten i Tylösand. Minutvärdet för systembelastningen gick från 25,40 till 10,83 respektive 10,29 till 28,52. Processorgränsen ändrades från 75 till 77 % respektive 83 till 77 %.

### Pendelbron före exempelfliken

På [Pendelbron](examples/pendelbron.ngputt.json) mätte jag sex moment vid 1 280 × 720, pixeltäthet 1. Jag öppnade ritvyn, panorerade, växlade till 3D, vred kameran, siktade och slog.

| Prov | Grafik | Intervall | Bilder/s per moment | Snitt för hela provet, bilder/s | Medel, ms | p95, ms | p99, ms | Längst, ms | Över 34 ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Pendelbron](measurements/1.2/j12-bridge-auto.json) | Auto | 940 | 53,17–58,77 | 56,34 | 17,75 | 25 | 45 | 297 | 21 |
| [Pendelbron](measurements/1.2/j12-bridge-high.json) | Hög | 861 | 38,39–60,01 | 49,97 | 20,01 | 31 | 34 | 123 | 8 |

Själva putten i Auto gav 57,17 bilder/s och p95 på 31 ms. Det längsta intervallet på 297 ms inträffade i ritvyn. Där minskade ritytan till 998 × 561 och återgick till full upplösning under panoreringen. I Hög hölls full upplösning. Kameravridningen gav 59,98 bilder/s och putten 38,39 med p95 på 33 ms. Minutvärdet för systembelastningen gick från 23,83 till 35,31 för Auto och från 41,48 till 27,77 för Hög. Processorgränsen var 83 % före Auto och 86 % vid övriga avläsningar.

Kör `COURSE=docs/examples/pendelbron.ngputt.json PAN=1 DETAIL=auto SAMPLES=140 npm run perf`. Se även [omprovet under annan belastning](#omprov-av-pendelbron-och-touren).

### Tidigare mätserier

Serien kördes på [bygget som väntar in Krabi före huvudmenyn](https://github.com/Caripson/NEXTGEN-PUTT/commit/48b13713656b2c78444cc001ad2972973eeb794a). [Nästa ändring](https://github.com/Caripson/NEXTGEN-PUTT/commit/289dadde9ac116ba5f2f377cb0ef34504e6596ea) lade till direktlänkar till de nio originalen i redigeringsläge. Fysik och grafik i spelet är oförändrade mellan dessa två byggen. Huvudserien togs före den sista justeringen av [vädereffekterna](#skydd-för-boll-och-kopp).

Varje länk innehåller råvärden och upplösning före och efter mätningen. Måtten är fönstrets storlek i CSS-pixlar och webbläsarens pixeltäthet (DPR). Auto anpassar den interna upplösningen till belastningen. P95 och längsta intervall är det största värdet för ett enskilt moment på raden. Sista kolumnen är summan över alla moment.

- **Touren** har 18 moment. För varje hål mätte jag först när spelaren siktade och sedan under en putt med 32 % kraft.
- **Krabi** har tre moment. De är huvudmenyn, siktning och ett slag med 79,8 % kraft över hoppet.
- **240 delar**, **Pendelbron** och **Coral inlet** har vardera sex moment. De omfattar ritning, panorering, 3D, rotation, siktning och slag. Jag importerade varje fil genom Course Studio och jämförde delarna i en ny export med indata före tidtagning. [Det största provet](../tools/capacity.ts) fyller Faraos vik med växter, sten och ljus upp till gränsen på 240 delar.

| Prov | CSS-pixlar / DPR | Grafik | Moment | Intervall | Bilder/s | Medel, ms | p95, ms | Längst, ms | Över 34 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Touren](measurements/1.2/shipping12-auto.json) | 1280 × 720 / 1 | Auto | 18 | 2902 | 58,75–60,09 | 16,64–17,02 | 19 | 48 | 4 |
| [Krabi](measurements/1.2/shipping12-phone.json) | 390 × 844 / 3 | Auto | 3 | 695 | 59,27–59,92 | 16,69–16,87 | 19 | 46 | 4 |
| [Krabi](measurements/1.2/shipping12-tablet.json) | 1180 × 820 / 2 | Auto | 3 | 690 | 58,67–59,68 | 16,76–17,05 | 19 | 45 | 5 |
| [Touren](measurements/1.2/shipping12-high.json) | 1280 × 720 / 1 | Hög | 18 | 2870 | 53,15–60,09 | 16,64–18,82 | 24 | 55 | 17 |
| [240 delar](measurements/1.2/shipping12-capacity.json) | 390 × 844 / 3 | Auto | 6 | 869 | 56,94–60,06 | 16,65–17,56 | 23 | 82 | 7 |
| [Pendelbron](measurements/1.2/shipping12-bridge.json) | 1280 × 720 / 1 | Hög | 6 | 798 | 22,43–60,03 | 16,66–44,58 | 144 | 232 | 91 |
| [Coral inlet](measurements/1.2/shipping12-coast.json) | 1280 × 720 / 1 | Hög | 6 | 866 | 43,32–60,01 | 16,66–23,09 | 91 | 142 | 13 |
| [Krabi](measurements/1.2/shipping12-menu.json) | 1280 × 720 / 1 | Auto | 3 | 693 | 59,09–59,70 | 16,75–16,92 | 20 | 56 | 2 |
| [240 delar](measurements/1.2/shipping12-full.json) | 1280 × 720 / 1 | Auto | 6 | 869 | 52,83–59,98 | 16,67–18,93 | 23 | 129 | 13 |
| [Krabi](measurements/1.2/shipping12-phone-wide.json) | 844 × 390 / 3 | Auto | 3 | 666 | 54,32–60,02 | 16,66–18,41 | 24 | 135 | 10 |
| [Krabi](measurements/1.2/shipping12-tablet-tall.json) | 820 × 1180 / 2 | Auto | 3 | 652 | 52,48–57,14 | 17,50–19,05 | 26 | 226 | 18 |

Vid Auto på touren låg varje medelintervall mellan 16,64 och 17,02 ms. Fyra av 2 902 intervall tog över 34 ms. På Hög var Kyoto långsammast med 53,15 bilder/s i rullning. Auto gav 60,03 i samma moment. Vid en stillastående ritvy kan spelet hoppa över själva ritningen för att spara arbete. Under panorering och rotation räknar [mätverktyget](../tools/drag.ts) även hur ofta programmet tömde en färgbuffert för att rita igen.

Jag körde raderna uppifrån och ned. Systemets belastningsvärde för senaste minuten i `uptime` gick från 4,70 när touren startade till 63,65 inför Coral inlet och 247,47 inför sista raden. `pmset -g therm` rapporterade 77–100 % tillåten processorfart. Under slaget på Pendelbron gav 98 intervall i snitt 44,58 ms och ett maximum på 232 ms. Varken det tappet eller de bästa intervallen kan överföras direkt till en telefon.

### Omprov av Pendelbron och touren

Jag började ett omprov när belastningsvärdet i `uptime` hade gått ner till 4,73. Först mätte jag Pendelbron och sedan Coral inlet. Den tillåtna processorfarten låg på 100 % vid start och slut för båda. Under slaget på Pendelbron blev medelintervallet 25,42 ms (39,34 bilder/s), p95 33 ms och längsta intervall 55 ms. Motsvarande siffror i den första serien var 44,58 ms (22,43 bilder/s), 144 ms och 232 ms.

| Prov | CSS-pixlar / DPR | Grafik | Moment | Intervall | Bilder/s | Medel, ms | p95, ms | Längst, ms | Över 34 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Pendelbron](measurements/1.2/light12-bridge.json) | 1280 × 720 / 1 | Hög | 6 | 866 | 39,34–59,98 | 16,67–25,42 | 33 | 55 | 9 |
| [Coral inlet](measurements/1.2/light12-coast.json) | 1280 × 720 / 1 | Hög | 6 | 878 | 59,42–60,14 | 16,63–16,83 | 19 | 36 | 1 |
| [Touren](measurements/1.2/light12-high.json) | 1280 × 720 / 1 | Hög | 18 | 2913 | 51,40–60,26 | 16,59–19,46 | 26 | 141 | 15 |
| [Krabi](measurements/1.2/light12-tablet-tall.json) | 820 × 1180 / 2 | Auto | 3 | 683 | 50,15–57,34 | 17,44–19,94 | 33 | 267 | 17 |
| [Krabi](measurements/1.2/light12-phone-wide.json) | 844 × 390 / 3 | Auto | 3 | 687 | 57,70–59,02 | 16,94–17,33 | 23 | 94 | 8 |
| [240 delar](measurements/1.2/light12-full.json) | 1280 × 720 / 1 | Auto | 6 | 865 | 50,87–59,57 | 16,79–19,66 | 30 | 133 | 16 |
| [Touren](measurements/1.2/light12-auto.json) | 1280 × 720 / 1 | Auto | 18 | 2909 | 54,51–60,02 | 16,66–18,35 | 25 | 134 | 23 |

Vid slutet av Hög på touren hade processorgränsen sjunkit till 75 %. Inför Auto var den 77 % och belastningsvärdet 54,27. Ett kort prov av välkomstsidans knappar i en annan process sammanföll med slutet av raden med 240 delar och starten av Auto. Vid Auto blev det 23 intervall över 34 ms av 2 909. Den här serien använder [bygget med redigeringsgenvägarna](https://github.com/Caripson/NEXTGEN-PUTT/commit/289dadde9ac116ba5f2f377cb0ef34504e6596ea).

### Auto på två egna banor

En tidigare ändring höll välkomstsidans knappar på plats vid tryck. Jag jämförde [det bygget](https://github.com/Caripson/NEXTGEN-PUTT/commit/e503b84c0419ac667c073067acbd5ad9f10b349c) med föregående version. Spelsidan under `play/`, dess kod, modeller och banfiler var byte för byte identiska. Följande tre mätningar gäller det nya bygget.

| Prov | CSS-pixlar / DPR | Grafik | Moment | Intervall | Bilder/s | Medel, ms | p95, ms | Längst, ms | Över 34 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Pendelbron](measurements/1.2/extra12-bridge-auto.json) | 1280 × 720 / 1 | Auto | 6 | 939 | 40,56–59,98 | 16,67–24,66 | 134 | 181 | 32 |
| [Coral inlet](measurements/1.2/extra12-coast-auto.json) | 1280 × 720 / 1 | Auto | 6 | 875 | 52,79–60,01 | 16,66–18,94 | 25 | 151 | 12 |
| [Pendelbron](measurements/1.2/extra12-bridge.json) | 1280 × 720 / 1 | Hög | 6 | 845 | 34,04–59,96 | 16,68–29,38 | 46 | 136 | 59 |

Under slaget på Pendelbron gav Auto 57,00 bilder/s (17,54 ms i snitt, p95 31 ms). Under rotation i editorn var p95 så hög som 134 ms, vilket kan ge kännbara ryck trots ett snitt på 40,56 bilder/s. Hög gav 34,44 bilder/s under slaget. Mätningarna är tagna vid olika tillfällen med belastningsvärden på 81,24, 174,29 och 194,45 vid start. De visar hur programmet betedde sig på en upptagen dator och ger inget exakt mått på kostnaden för högre detaljnivå.

### Egen bana från ritning till putt

[Coral inlet](measurements/1.2/coral-inlet.ngputt.json) har 28 delar, en hårnål och strand längs båda armarna. [Mätningen](measurements/1.2/coral-inlet-high.json) i [bygget med den nya stranden](https://github.com/Caripson/NEXTGEN-PUTT/commit/4020e6a) kördes i Hög vid 1280 × 720. Inget registrerat intervall översteg 34 ms.

| Moment | Bilder/s | Medel, ms | p95, ms | Längst, ms |
| --- | ---: | ---: | ---: | ---: |
| Ritning | 59,96 | 16,68 | 19 | 21 |
| Panorera i ritning | 60,01 | 16,66 | 19 | 28 |
| Inspektera i 3D | 60,01 | 16,66 | 19 | 22 |
| Rotera i 3D | 60,01 | 16,66 | 18 | 22 |
| Sikta | 59,98 | 16,67 | 19 | 29 |
| Boll i rörelse | 59,88 | 16,70 | 19 | 32 |

Kör `COURSE=docs/measurements/1.2/coral-inlet.ngputt.json PAN=1 DETAIL=high SAMPLES=140 npm run perf` mot [en lokal förhandsvisning](PUBLISHING.md).

### Touren efter ändringen av kronbladen

Jag spelade om de 18 momenten på [bygget med de nya bladen i Kyoto](https://github.com/Caripson/NEXTGEN-PUTT/commit/2272e9529a2fa534a7d9632dac70a26335130da9). WebKit körde en serie i taget. Minutvärdet för systembelastningen gick från 13,14 till 3,32 vid Auto och från 1,42 till 2,71 vid Hög. macOS rapporterade 100 % för `CPU_Speed_Limit` före och efter båda serierna.

| Prov | CSS-pixlar / DPR | Grafik | Moment | Intervall | Bilder/s | Medel, ms | p95, ms | Längst, ms | Över 34 ms |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Touren](measurements/1.2/f12-auto.json) | 1280 × 720 / 1 | Auto | 18 | 2 963 | 59,95–60,03 | 16,66–16,68 | 19 | 29 | 0 |
| [Touren](measurements/1.2/f12-high.json) | 1280 × 720 / 1 | Hög | 18 | 2 965 | 58,22–60,23 | 16,60–17,18 | 20 | 38 | 1 |

I Kyoto gav Auto 60,03 bilder/s under siktning och 59,95 vid putten. Hög gav 60,01 respektive 58,22 bilder/s. Under putten i Kyoto var p95 18 ms i Auto och 20 ms i Hög. Det enda intervallet över 34 ms kom under putten i Krabi på Hög och tog 38 ms.

## Tid till första användbara vy

[Startprovet](../tools/loading.ts) kördes i WebKit på iMacen i ett 1 180 × 820 stort fönster på en lokal HTTP-server. Varje vy öppnades tre gånger med en ny webbläsarprofil. Verktyget läser sidans klocka vid det andra bildanropet där det valda elementet har synliga mått. På välkomstsidan väntar det också på att omslagsbilden avkodats och på ett nytt bildanrop. Antalet resurser avser vad webbläsaren registrerat när mätningen läses av.

| Vy och mätpunkt | Antal resurser | [Tre starter i utgåvan](measurements/1.2/s12-start.json), ms | Median, ms | [Efter väderändringen](measurements/1.2/loading.json), median i ms | [Tidigare under hög belastning](measurements/1.2/loading-busy.json), median i ms |
| --- | ---: | --- | ---: | ---: | ---: |
| Välkomstsidans spelknapp och bild | 7 | 552, 487, 492 | 492 | 891 | 1 049 |
| Spelmenyn med aktivt Snabbspel | 18 | 2 251, 1 895, 2 153 | 2 153 | 3 042 | 5 307 |
| Lokal match på Pendelbron med aktiv startknapp | 32 | 2 709, 2 848, 2 642 | 2 709 | 3 874 | 11 141 |
| Pendelbron i Course Studio med synlig rityta | 45 | 2 363, 2 171, 2 214 | 2 214 | 3 245 | 10 136 |

Jag körde `EXAMPLE=pendelbron REPEAT=3 npx tsx tools/loading.ts`. Det första provet gällde [versionen före väderändringen](https://github.com/Caripson/NEXTGEN-PUTT/commit/e503b84c0419ac667c073067acbd5ad9f10b349c). Under den körningen sjönk datorns rapporterade processorgräns till omkring 30 %. I serien efter väderändringen låg den kring 83–88 %. I [provet före exempelfliken](measurements/1.2/j12-start.json) gick minutvärdet för systembelastningen från 26,11 till 21,90 och processorgränsen från 83 till 80 %. I utgåvans tolv starter gick belastningen från 5,90 till 4,93 och processorgränsen från 100 till 91 %. Drivrutinens och systemets cache kan finnas kvar mellan profilerna. Mätningarna innehåller ingen hämtning över internet. Skillnaderna mellan serierna går inte att tillskriva ändringen i spelet.

## Från ren klon till ZIP

En [ren klon från GitHub](https://github.com/Caripson/NEXTGEN-PUTT/commit/cac80bf8adb9a0a4e570966d9b4153aedbff9511) med Node 22.17.0 och npm 11.7.0 gav 0 rapporterade sårbarheter vid `npm audit`. Jag körde `npm ci`, `npm run check` och ett andra bygge med `BASE_PATH=/NEXTGEN-PUTT/`. [CI för klonen](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52394816264) kontrollerar även att de genererade banorna går att återskapa.

| Arkiv | Filer | Uppackat, byte | JavaScript efter gzip, byte | ZIP, byte |
| --- | ---: | ---: | ---: | ---: |
| [Webbrot](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.2.0/NEXTGEN-PUTT-v1.2.0-static.zip) | 254 | 12 362 304 | 617 715 | 10 844 443 |
| [Pages](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.2.0/NEXTGEN-PUTT-v1.2.0-pages.zip) | 254 | 12 365 164 | 617 974 | 10 851 560 |

JavaScript-kolumnen summerar 40 komprimerade filer, inklusive miljöer och verktyg som laddas först vid behov. Vite påpekade att Three.js är över 500 kB efter minifiering. Den filen var 510,74 kB, eller 128,76 kB efter gzip. [Välkomstsidan](../tests/browser/welcome.spec.ts) laddar varken Three.js, någon banfil eller koden för en arbetstråd före spelstart.

[Byggkontrollen](../tools/static.ts) jämför bland annat licenser, sökvägar, schema och banor. Jag testade arkiven med `unzip -t`, packade upp varje arkiv i en egen tom katalog och jämförde varenda fil med bygget. De tolv fristående banfilerna matchade exemplaren i båda paketen. [Kontrollsummorna](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.2.0/SHA256SUMS) omfattar även de två svenska filmerna.

Sedan startade jag en statisk server per uppackat arkiv. [Leveransprovet](../tools/deployment.ts) hämtade de publicerbara filerna via HTTP och jämförde dem med bygget. I rotpaketet stämde alla 254 filer. WebKit klarade 34 valda prov på 6,2 minuter där, inklusive omladdning, välkomstsida, delbibliotek, bygguide, rundbyggare, delning, sidstyrning under ett drag och automatiskt hålbyte. Två extra fall krävde Chromium. I Pages-paketet stämde 254 av 254 filer. På Mac klarade WebKit 26 alla 86 tillämpliga prov från det paketet på 23,8 minuter. Den automatiserade världstouren tog 3,1 minuter och gav [12, 13 och 13 slag på scorekortet](screens/1.2/scoreboard.jpg).

### Tolv filer i ett och samma bibliotek

I WebKit på Mac importerade jag utgåvans tio enskilda hål och två rundor från fil i **Bygg bana**. Jag exporterade varje fil från biblioteket igen. Alla 23 hål fick egna identiteter och behöll namn, par, väder och delar. Startskärmen för lokal match visade hålen i filernas ordning och rätt totalpar för både **Kust till kust** och **Mini Golf World Tour**. Efter omladdning fanns 23 poster under **Mina banor** och [två sparade spellistor](screens/1.2/import-rounds.jpg).

Sedan valde jag **Utmana en vän** på Faraos vik. Under första draget låg kraften kvar på 22,1 % när jag styrde åt vänster. Efter **Jag är redo** började nästa spelare med noll slag och en ny boll. Den första spelarens boll syntes som en genomskinlig markering i porten.

| Första spelaren siktar −5,3° | Andra spelaren tar över |
| --- | --- |
| [![Vinkel och kraft framför pyramidporten](screens/1.2/import-aim.jpg)](screens/1.2/import-aim.jpg) | [![Ny boll och markering vid porten](screens/1.2/import-second.jpg)](screens/1.2/import-second.jpg) |

## Genomgången på svenska

[Hämta filmen](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.2.0/NEXTGEN-PUTT-sv.mp4) · [Kapitel och övningar](WORKSHOP.md) · [Inspelning](../tools/film.ts) · [Kodning](../tools/encode-film.ts)

[Det korta klippet](https://github.com/Caripson/NEXTGEN-PUTT/releases/download/v1.2.0/NEXTGEN-PUTT-sikta-sv.mp4) visar första kapitlet. Putten i Krabi går i på ett och Snabbspel går vidare till Tylösand. Jag kodade klippet från 564 bildrutor. FFprobe visade H.264, 1280 × 720, 18,8 s och 8 694 304 byte. FFmpeg avkodade hela klippet utan fel. I [WebKit](measurements/1.2/aim-movie.json) granskade jag nio positioner och spelade upp det från början till slut.

Den längre filmen är en separat H.264-fil med svensk text, sex kapitel och inget ljudspår. FFprobe läste 2 569 bildrutor vid 30 bilder/s, 1280 × 720, 85,633 s och 51 067 131 byte. Spelbilden kommer från ett 1280 × 632 stort fönster i det [lokala produktionsbygget](https://github.com/Caripson/NEXTGEN-PUTT/commit/65d7a77e42b9e3487d9c17d3e44b0b16d4217ec6). Den följande justeringen av mottagarens inbjudan på korta skärmar berör ingen av filmens vyer. Verktyget lägger till pekarring och undertexter, hoppar över laddningsbilder och styr klockan för att ta en bild per steg. Uppspelningsfarten säger därför inget om datorns bildtid.

En första inspelning av kapitel fem gav 56 bilder där banan saknades. Jag tog 64 bilder vardera av en stillastående ritvy i eget fönster, i en inbäddad vy, med styrd klocka och med bevarad ritbuffert. Alla fyra serierna visade banan även när inget nytt ritades. Jag lät bara inspelningsverktyget behålla den senaste ritbufferten vid varje bildtagning och spelade in alla sex kapitlen på nytt. Kapitel fem hade därefter noll tomma bilder av 377 i samma prov.

FFmpeg avkodade den färdiga filmen utan rapporterade fel. [Kontrollen av varje bild](../tools/encode-film.ts) jämför lägsta och högsta ljusvärde i ett utsnitt på 112 × 330 pixlar där banan eller rutnätet ska synas. Samtliga bildrutor hade större skillnad än sex steg. Jag granskade även exempel på slag, hålbyte, frihandsritning, hinder, ljus, slagkarta och lokal match. Slutligen öppnade jag [MP4-filen i WebKit](measurements/1.2/movie.json) på Mac, sökte till 22 positioner, granskade bilderna och spelade upp den från start till slut utan rapporterade fel. Filmen ingår inte i spelets nedladdning.

## Kvar att prova på hårdvara

Målet är 60 bilder/s på en modern dator och stabila 30 på en representativ iPhone och iPad. Telefon- och surfplatteproven ovan kördes med emulerade mått, pekhändelser och pixeltäthet på dator. Ingen fysisk iPhone eller iPad fanns tillgänglig. WebKit på dator kan inte avgöra prestanda, verkligt minnestryck eller hur Safaris verktygsfält samspelar med gester på dessa enheter.

1. Öppna spelet i en vanlig Safari-flik. Prova snabba och små drag på bollen, avbrott med andra fingret och rotation under laddning. Kontrollera nederkant och tillbaka-svep med adressfältet både öppet och infällt.
2. [Mät bildtid i spelet](QA.md#mät-i-en-vanlig-safari-flik) under siktning och putt, först i Auto och sedan Hög. Upprepa efter en hel tour. Notera enhetsmodell, systemversion, läge, orientering och speltid.
3. Prova att rita med fingret, nypa för att zooma, gå mellan 3D och ritläge på en stor bana, dela länken till en annan enhet och importera en fil från Filer. Prova högtalare, hörlurar, flikbyte och återupptagning efter längre vila.

På den här äldre iMacen har hårdvaruaccelererad Chromium tidigare förlorat WebGL-kontexten. Under en längre serie högupplösta bildexporter med täta storleksbyten i WebKit uppstod också en kontextförlust och macOS skrev rapporter om GPU-omstart. Orsaken är okänd. [Bildverktyget](../tools/postcard-lab.ts) använder nu programvarurendering som standard och kontrollerar kontext och kontrast före varje skrivning. Testsviten provar även återhämtning vid en framkallad kontextförlust. Det utesluter inte framtida drivrutinsproblem.
