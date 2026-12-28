# NEXTGEN PUTT 1.1 · Testprotokoll

27–28 december 2026 · [Testat spelbygge](https://github.com/Caripson/NEXTGEN-PUTT/commit/cc3d1d453762a7f8e649d61f88f1477cccdab540) · [Webbläsartester](BROWSER_RESULTS-1.1.md) · [Kör testerna själv](PUBLISHING.md) · [Protokoll från 1.0](QA.md)

[Banbibliotek och import](#banbibliotek-import-och-skärmbyte) · [Bollfysik, datorer och sparfiler](#spel-och-lagring) · [AI på egna hål](#alla-sex-nivåer-på-egna-hål) · [Bildtider](#omprov-av-spel-och-byggare) · [Byggaren](#240-delar-i-byggaren) · [Laddning](#tid-tills-det-går-att-börja) · [Webbläsare](#bygge-och-webbläsare) · [Fysisk hårdvara](#det-som-återstår-på-fysisk-hårdvara)

Mätningarna av bilder, ljud, laddning och spel på [det första fulltestade 1.1-bygget](https://github.com/Caripson/NEXTGEN-PUTT/commit/f5a6eb0d43d44cbc3ef8982125d09c668055518d) står kvar för jämförelse. Efter det tillkom prov för egna banor, ändringar i banbiblioteket och nya mätningar. [Slutkontrollen](#bygge-och-webbläsare) gäller versionen med alla ändringar.

## Den nya vägen in i spelet

[Guiden på dator](screens/1.1/welcome.jpg) och [på telefon](screens/1.1/welcome-phone.jpg) har var sin Krabibild. I ett tidigt WebKit-prov hämtades båda i telefonläget. Det gjorde att den sidan läste 1 023 665 byte. Bildvalet sker nu före första renderingen. Vid rotation byter bilden format. [Testet](../tests/browser/welcome.spec.ts) kräver en bildförfrågan för Krabi på första visningen och kontrollerar sedan källa, knappmått och sidbredd i sju storlekar.

Med tre nya WebKit-profiler öppnade jag rotbyggets två ingångar. Jag tog med webbförfrågningar fram till 1,4 sekunder efter att startknappen visats. Tabellen summerar motsvarande byggda filers storlek i byte före eventuell HTTP-komprimering. Siffrorna beskriver ett förlopp utan rullning. Bläddrar man bland banor eller öppnar delbiblioteket hämtas fler bilder.

| Första vy | CSS-pixlar | Filer | Byte | Hål |
| --- | ---: | ---: | ---: | --- |
| Guide, stående | 390 × 844 | 6 | 489 546 | Inga |
| Guide, liggande | 1280 × 720 | 6 | 845 968 | Inga |
| [Spelmeny](screens/1.1/menu.jpg) direkt via `/play/` | 1280 × 720 | 18 | 2 989 423 | Krabi |

[Lista per förfrågan](measurements/1.1/first-load.json). Alla svar kom från samma ursprung. Guiden laddade varken Three.js, någon AI-worker eller ett hål från touren. Övningsgreenen är ett fristående hål i [guidekoden](../src/welcome/green.ts). Den använder spelets ordinarie fysik vid 120 Hz och ritar rörelsen i SVG. Standardförsöket med 4° och 34 % gick i kopp. Testet provade även ett för svagt slag och kontrollerade att bara inställningarna hade skrivits till lokal lagring.

[Din första putt](screens/1.1/how.jpg) · [Bygg ditt första hål](screens/1.1/build.jpg) · [Bygg vidare på spelet](screens/1.1/develop.jpg)

På svenska och engelska hittade jag 132 unika länkar per språk genom att öppna alla avsnitt, gå varvet runt i galleriet, välja de tre olika mallarna och klicka på alla delar i biblioteket med Havsborgen vald. Fyra av länkarna pekade på avsnitt på sidan, sju på banfiler och 23 på filer i repot. Jag jämförde de 23 sökvägarna med Gits fillista.

I ett separat WebKit-prov i 980 × 590 öppnade jag [alla 97 vägar från guiden till spelet](measurements/1.1/guide.json) i det engelska rotbygget. Jag kontrollerade vilken meny som öppnades, namnen på hål och mallar samt att adressen ändrades till `/play/`. För alla 72 verktyg stämde namnet i placeringsrutan med vald del och texten fick plats på skärmen. Inga HTTP-fel eller JavaScript-fel registrerades i provet. Det kontrollerar valet av verktyg. Själva placeringen av bland annat en palm prövas i [webbläsarsviten](../tests/browser/welcome.spec.ts).

Jag öppnade även de tre [genvägarna i bygguiden](STUDIO.md#bygg-en-miljö-runt-hålet) med pekinmatning på svenska i WebKit. Jag placerade en palm i Kristallagunen, en pyramidport i Soltemplet och en grotta i Havsborgen. Alla nio försök i 390 × 844, 844 × 390 och 1180 × 820 visade rätt del i **Egenskaper** efter tryck. Jag öppnade varje byggtips och använde **Ångra** och **Gör om**. Provet kontrollerar gränssnittet och gör inget antagande om spelbarheten för en godtycklig placering.

### Läsa och navigera

Jag öppnade tio vyer i [Chromium](measurements/1.1/access-chromium.json) och [WebKit](measurements/1.1/access-webkit.json), först på svenska i 1280 × 720 och sedan på engelska i 390 × 844. De omfattade guide, delbibliotek, huvudmeny, inställningar, spel, paus, matchval, val av byggmall, repriser och editor. Jag körde axe-core 4.14.1 som ett separat lokalt provverktyg. Spelet laddar ingen kod från verktyget.

Första provet hittade bland annat en dold hålbeskrivning i länkens upplästa namn och två namnlösa sidopaneler i editorn. Efter ändringarna rapporterade verktyget noll överträdelser över de 40 provade vyerna. Det kunde inte avgöra kontrasten för all text. Det finns separata [tangentbordsprov](../tests/browser/welcome.spec.ts) för mobilmenyn och hur man kommer tillbaka till knappen när man stänger biblioteket. [Menyn i 320 × 568](screens/1.1/menu-small.jpg) lämnar plats mellan hjälplänken och flaggan.

Jag jämförde [fem skärmstorlekar före kontraständringen](measurements/1.1/contrast-before.json) med samma storlekar efteråt på svenska i WebKit. För **Snabbspel** ökade det lägsta uppmätta kontrastförhållandet från 2,80 till 5,28 mot 1. För introduktionstexten ökade det från 2,50 till 6,10. Knapptexten är nu mörkblå mot korall och delar av bilderna tonas ned bakom texten.

I [slutmätningen](measurements/1.1/contrast.json) ingår vardera språkets nio omslag och en spelmeny i nio skärmstorlekar. [Verktyget](../tools/contrast.ts) läser textfärg, storlek och läge, döljer texten och tar en skärmbild utan textskugga. Det jämför varannan pixel i sidled och höjdled bakom synlig text inom de valda områdena. Gränsen var 4,5 mot 1 och 3 mot 1 för stor text. Alla 1 066 745 provpunkter bakom 2 270 textstycken i 180 vyer klarade respektive gräns. Provet omfattar mellanrum mellan bokstäver. Det gäller stillbilder och ett fryst ögonblick av spelmenyn. Det är ingen fullständig tillgänglighetsgranskning. VoiceOver och fysisk pekinmatning på iOS återstår.

## Delbibliotek, byggverktyg och moduler

- [Alla 72 delar](screens/1.1/catalogue.jpg) har en bild, standardmått, sökord, namn och ett byggtips på svenska och engelska. Ett webbläsarprov [jämförde de två pyramiderna](screens/1.1/catalogue-search.jpg), valde en palm, öppnade exemplet i byggaren och placerade palmen. Banans export skedde med samma import- och exportkod som originalen.
- 13 delar formar banan, 12 påverkar spelet som hinder eller underlag och 47 är dekor. [Testerna](../tests/objects.test.ts) omfattar bland annat den roterade grottans varierande takhöjd och träffriktning, träffar i hög fart mot kil och studspelare, tvåarmad rotor och passager förbi en rörlig barriär. En hel rad föremål som ritats med [penseln](../tests/brush.test.ts) kan ångras med ett tryck.
- [Modultestet](../tests/modules.test.ts) läser beroenden från TypeScript. Det kontrollerar att bland annat bollfysik, regler, datorspelare, redigeringsdata och övningsgreen kan användas utan React, Three.js och webbläsarens DOM. En separat typkontroll använder [tsconfig.core.json](../tsconfig.core.json).
- En bana gick igenom samtliga 12 miljöer med sex väderval i varje. Testet gick via redigering, ångra, gör om och filutbyte. Ett oförändrat provslag gav samma fysik i alla 72 kombinationer. Det gäller visuell miljö och väder. Faktisk vind är ett separat spelvillkor. Kombinationerna kontrollerades i data och simulering. De har inte alla granskats visuellt på varje enhet.
- Jag följde [exemplet med en träpollare](EXTENDING.md) i en separat kopia av koden. Bildgeneratorn skapade bild 73, importören läste den nya delen och de 15 berörda testerna gick igenom. Det är ett exempel för vidareutveckling. Spelet levereras med 72 delar.
- Jag byggde [Kvällsputten, Lyktorna i Krabi och Returen](STUDIO.md) i den svenska editorn i WebKit, exporterade och läste in dem igen. De nya kopiorna hade samma utformning. AI-provet sänkte bollen på 1, 2 respektive 2 slag.

### Alla delar på samma ritbord

I [svenska WebKit](measurements/1.1/placements-sv.json) och [engelska Chromium](measurements/1.1/placements-en.json) började jag med **Tom bana** i 1250 × 780 på Låg och valde alla 72 verktyg i ordning. Playwright tryckte på varje knapp och placerade delen på ritbordet. Jag kontrollerade namnet på knappen, i placeringsrutan och i **Egenskaper**, hela byggtipset och att bilden gick att avkoda. Alla bilder var 240 × 160. Jag jämförde också delarnas X och Z i de båda exporterna. Alla koordinater stämde.

Min första jämförelse väntade sig 72 delar i exporten. Jag hade missat att [byggaren](../src/editor/draft.ts) lägger till en raksträcka när den första startplattan saknar underlag. Jag kontrollerade nu den raksträckan, dess sarger och därefter alla 72 valda delar i ordning. Alla 73 hade unika id:n. Efter import och omladdning fanns två sparade hål med olika id:n i varje motor. Jag exporterade båda på nytt och jämförde delar och miljövillkor med originalexporten. Allt stämde. Detta är ett prov av verktyg och filutbyte. Delarna i det här utkastet bildar ingen sammanhängande spelväg.

[Ritbord med alla delar](screens/1.1/all-parts.jpg) · [De två kopiorna i biblioteket](screens/1.1/all-parts-copies.jpg)

### Från tom bana till lokal match

Jag följde [Två meter i Krabi](STUDIO.md#två-meter-i-krabi-från-tom-bana) i WebKit på svenska i 1250 × 780 med palm och pyramid. Med oförändrade grundinställningar för Krabi gick en rak putt på 30 % i direkt. Frö 305920683 och kommandot `--shot 0 0.3 227` syns i [den verifierade kopian](screens/1.1/blank-verified.jpg). Jag läste tillbaka exporten med importören och simulerade samma riktning och kraft från tee med frö 1 till 30 och startsteg 0, 210, 520, 960 och 1800. Alla 150 gick i.

Jag byggde även samma tvåmetershål utan dekor med pekinmatning i 390 × 844 i WebKit på Mac. Jag kontrollerade de tre delarnas lägen genom att exportera banan. Efter godkänt provspel öppnade **Utmana en vän** två människoplatser. Jag fyllde i namnen Lin och Kim, spelade en putt per person och fick 1–1. I det ena provet vann Lin [särspelet med 1–2](screens/1.1/phone-playoff.jpg). Det [ordinarie scorekortet](screens/1.1/phone-regulation.jpg) visade fortfarande 1–1. I det andra provet valde jag [delad seger](screens/1.1/phone-shared.jpg) och **Revansch**. Den nya matchen började på noll. All inmatning i de här proven kom från Playwright.

### Från export till spelknapp

I [Faraos vik](examples/faraos-vik.ngputt.json) byggde jag en pyramidport och ett grottvalv på var sin sida om en U-sväng, med palmer på öarna. Export och ny import i WebKit bevarade alla 22 delar med ett nytt id. Spelets provspel gick i kopp på två slag. Jag upprepade provet från en terminal med följande kommando och de två slagen från redigerarens kontrollpanel.

```sh
npm run holecheck -- docs/examples/faraos-vik.ngputt.json --sv --seed 3603552238 --shot 7.072141809743016 0.9357937558487347 139 --shot 135.52253435654916 0.24647165412618158 139
```

[Filproven](../tests/bonus.test.ts) kontrollerar att ett nytt hål kan läggas till utan en bild eller programändring. De avvisar bland annat spellistor, upptagna namn, okänt format och ett hål utan kopp. [Webbläsarprovet](../tests/browser/welcome.spec.ts) laddar ned Faraos vik och jämför innehållet med filen i repot, öppnar en lokal match, startar den, öppnar en redigerbar kopia och kontrollerar både kopian och den sparade matchen efter omladdning. Ett okänt filnamn utlöser ingen hämtning av en okänd bana.

I en separat klon följde jag [instruktionen för nya hål](EXTENDING.md). Jag använde Kristallagunen som mall, bytte till Kyoto, ändrade vind och ljus, lade till en lykta och kallade hålet **Över ån**. Efter ett lyckat provspel lade jag endast till `docs/examples/min-bana.ngputt.json`. [En femte knapp](screens/1.1/example-flag.jpg) dök upp automatiskt efter bygget. De 196 filerna i försöket stämde över HTTP. Den nedladdade filen var identisk och den redigerbara kopian fick eget id med samma 23 delar och förhållanden. Jag körde `ONLY=bonus-min-bana npm run postcards` och byggde om. Provet upprepades med [en bild från spelet](screens/1.1/example-card.jpg) och [den nya banan i slagvyn](screens/1.1/example-play.jpg). Även då matchade samtliga filer över HTTP, nu 197 stycken. Över ån finns bara i det här försöket.

### Tre nya redigerbara exempel

De tre exemplen lästes in genom den vanliga importören. Med frö 1 och start vid tidssteg 0 gick alla i kopp genom respektive öppning. Kommandona fungerar med `npm run holecheck --` följt av sökväg och argument.

| Bana | Fil och argument |
| --- | --- |
| Soltemplet | `public/examples/temple.ngputt.json --seed 1 --shot 1.04 0.49 0` |
| Kristallagunen | `public/examples/lagoon.ngputt.json --seed 1 --shot -1.23 0.46 0` |
| Havsborgen | `public/examples/keep.ngputt.json --seed 1 --shot 0.89 0.49 0` |

## Banbibliotek, import och skärmbyte

Vid en kontroll med alla utgåvans banfiler i en tom svensk WebKit-profil krympte korten när biblioteket fyllde skärmen. Namn och spelknappar klipptes. [Före ändringen](screens/1.1/library-before.jpg) och [efter ändringen](screens/1.1/library.jpg) visar samma 16 hål i 1180 × 820. Nu anpassar sig varje rad till sitt längsta kort. På [stående telefon](screens/1.1/library-phone.jpg) och [liggande telefon](screens/1.1/library-landscape.jpg) ligger bild och namn bredvid varandra. Den sista knappen spelar hålet direkt.

- [Webbläsartestet](../tests/browser/library.spec.ts) återskapade felet på det tidigare bygget. Det öppnar en lista med 16 hål, där ett namn består av 64 W. Det kontrollerar att alla 16 miniatyrer går att avkoda till 384 × 216, växlar mellan sju skärmformat och öppnar det sista hålet. Bytet från 568 × 320 till 667 × 375 är med för att en lång rubrik tidigare kunde kapas när antalet kolumner ändrades.
- Ett bredare prov omfattade 15 fönsterstorlekar, fyra flikar och två språk i både [WebKit](measurements/1.1/library-webkit.json) och [Chromium](measurements/1.1/library-chromium.json). Som i [provet av säkra skärmkanter](../tools/insets.ts) ersattes CSS-värdena för skärmens kanter med provmått. Varje motor visade 120 vyer, 4 470 knappytor och 1 020 namn. Alla knappar var minst 44 × 44 CSS-pixlar. Testet rullade fram sista kortet och kontrollerade träffytan i knappens mitt.
- [Tangenterna](measurements/1.1/library-focus.json) flyttade fokus mellan sex knappar per kort i **Mina banor**, först själva kortet och sedan de fem åtgärderna. Tab i Chromium och alternativtangenten tillsammans med Tab i WebKit på macOS gav rätt ordning, synlig yta och tre pixlars fokusram i 96 steg per format. Jag provade 1180 × 820, 390 × 844, 568 × 320 och [320 × 568](screens/1.1/library-focus.png). Med enbart Tab hoppade den här WebKit-installationen förbi knapparna.
- Från en tom profil importerade jag de sju [exempelhålen](STUDIO.md#exempelfiler) och världstouren och exporterade varje fil genom gränssnittet. Alla 16 kopior fick egna ID:n och behöll namn, par, delar och villkor. Efter omladdning startade jag **Utmana en vän** på Faraos vik. Efter ett slag och **Jag är redo** fick spelare två ta över med noll slag.

### Knappnamn och kontrast

När jag lade status, version och par inuti knappen ändrades också dess namn. Testerna i [WebKit](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52187796624/job/161380169989) och [Chromium](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52187796624/job/161380170045) hittade därför varken **Spring tide** eller **North lane**. En första ändring av namnet räckte för de proven. [axe-core](measurements/1.1/library-access.json) hittade ändå 28 fall i sex vyer där texten inuti knappen skilde sig från namnet. Det utökade provet som läser hela knapptexten upptäckte samma fel i ett äldre uppackat bygge.

Nu är namnet knappens egen text. Raden under är ett separat element som knappen hänvisar till med `aria-describedby`. När det finns stöd för CSS `subgrid` kan raden ligga intill bilden även när rubriken upptar flera rader. Provet kontrollerar att namnet, beskrivningen och knapparna har egna ytor.

Jag kontrollerade namnen och beskrivningarna för 16 hål på båda språken i WebKit och Chromium. I de 48 vyerna av de fyra flikarna rapporterade axe-core 4.14.1 inga överträdelser efter ändringen. Verktyget lämnade en del färgkontraster oavgjorda. Ett separat [prov av kontrasten](measurements/1.1/library-contrast.json) använde samma mätmetod som för välkomstsidan. För text inuti en rullningsyta tog jag bara med den del av texten som befann sig innanför ytan. WebKit visade 54 vyer på svenska och engelska med 1 352 textstycken. Alla 342 117 provpunkter klarade gränsen. Lägsta kontrast var 5,07 mot 1 för vanlig text och 9,50 mot 1 för stor text.

### Tid att öppna en spellista

Ett prov med Chromium och SwiftShader på en belastad iMac hann inte visa importbeskedet inom 45 sekunder. En tidigare diagnostikkörning hade också passerat 75 sekunder. Jag mätte tiden från filfältets ändringshändelse till dess att importbeskedet fanns i dokumentet. Klockan för respektive bild startade vid anropet till `toDataURL`. För 16 hål skrivs 17 PNG-bilder inklusive spellistans förhandsbild. Filval, start av spelet och hämtning av banfilen ingår inte i tiderna nedan.

| Webbläsare, 840 × 550, Låg | Tidigare bygge, ms | Samma bygge med enbart läsinställning, ms | Nytt bygge, ms |
| --- | ---: | ---: | ---: |
| Chromium 141, SwiftShader | 48 458 och 36 130 | 181 och 184 | 203 och 181 |
| WebKit 26 | 301 och 277 | 288 och 286 | 302 och 260 |

Jag mätte [import och bildläsning i 14 körningar](measurements/1.1/library-imports.json). Det nya bygget i den här jämförelsen är [d0d7d00](https://github.com/Caripson/NEXTGEN-PUTT/commit/d0d7d0027710ffcf17ddd3dc5441b0e7c493d04c), före den sista justeringen av knappnamn och beskrivning. Den första filen hade 56 511 byte och 215 delar. Den bestod av världstouren följd av de första sju hålen en gång till. I [det tidigare bygget](https://github.com/Caripson/NEXTGEN-PUTT/commit/eb2bcb973a6bc5fb54a7c2dd555830e9f81ad242) tog själva bildläsningen 48 305 respektive 35 967 ms i Chromium. Jag körde först ordinarie inställningar, sedan två försök där provverktyget enbart lade till `willReadFrequently` på de små 2D-ytorna, därefter ordinarie igen. [Ändringen i spelet](../src/editor/thumbnail.ts) ger webbläsaren möjlighet att undvika väntan på 3D-kön. Summan för bildläsningarna i de båda nya Chromiumproven blev 78 och 82 ms. Andra jobb pågick samtidigt på datorn. De långa väntetiderna gäller just den här programvarurenderingen. Två försök per utförande räcker inte för att förutsäga tiden på en annan dator.

Jag provade även **27 hål med 240 delar vardera**. Jag skapade 27 kopior av [belastningshålet](../tools/capacity.ts) med olika ID:n och namn. Filen var 1 875 319 byte. Importen tog 855 ms i Chromium och 1 423 ms i WebKit med samma mätmetod. Jag avkodade alla 27 förhandsbilder, laddade om, öppnade spellistan och exporterade den igen. Alla 6 480 delar, ordningen, namnen och miljövillkoren stämde i båda motorerna. Varje hål fick ett nytt unikt ID.

### Biblioteket i vila

Jag räknade [WebGL-anrop i WebKit](measurements/1.1/library-draws.json) med världstouren importerad. Under tre sekunder i vila sjönk antalet ritanrop från 540 till 0. Vid rullning över 60 bildrutor och 350 ms efteråt gick antalet från 270 till 0. Jag räknade `drawElements`, `drawArrays` och de två varianterna för instanser. Bakgrunden ritades om vid alla fem fönsterbyten och animationen fortsatte vid återgång till huvudmenyn. Spellistan behövde tidigare en ny förhandsbild vid varje storleksbyte. Nu återanvänds bilden för samma sparade version. Mätningen avser anrop till spelets WebGL-kontext. Energiförbrukningen har inte mätts.

## Spel och lagring

- [Banprovet](../tests/tour.test.ts) spelade alla nio original inom par med [16 sparade slagserier](../tests/fixtures/tour.json), inklusive genvägen och den längre vägen i Krabi. Renderingsscheman för 30, 60 och 120 bilder/s gav identiska resultat för de jämförda lägena, poängen och händelserna i samma motor. 2 160 andra utslag testade avslut och återställning.
- [Fysikproven](../tests/physics.test.ts) omfattar bland annat stoppsträcka på fem underlag, tunn sarg, rampskarv, två höjder, lä och kopprullning. [Regler](../tests/match.test.ts) och [repriser](../tests/replay.test.ts) prövas även utan webbläsare. [Parametrarna](PHYSICS.md) anger vilka antaganden modellen gör.
- [Datorprovet](AI_RESULTS.md) kördes igen med 30 vindfrön per hål och nivå. Alla [1 620 rader](ai-trials.csv) stämde med tidigare resultat. Rookie fick 3,15 slag i snitt och sänkte 265 av 270. Master fick 1,24 och sänkte 270 av 270. Dessa jämförelser använder full sökbudget. En datorspelare i spelet har dessutom en tidsgräns.
- [Uppgraderingsprovet](../tools/upgrade.ts) kördes i både Chromium 141 och WebKit 26 på Mac. Jag bytte ut rotbygget från 1.0 mot 1.1 på samma ursprung med en pågående putt. Den första spelaren fick exakt ett slag, datorspelaren fortsatte, en andra människa kunde ta över och alla tre fick var sitt slag på scorekortet. Ett tidigare verifierat eget hål hade samma export och verifieringsstatus. En favorit från 1.0 gick att se och upprepa i **Slå det där!**.
- Under ett första Chromium-prov bytte jag sida omedelbart efter att ha märkt en repris i 1.0. Stjärnan visades på knappen, men favoriten saknades i slutet av provet. Jag kunde inte fastställa när den förlorades. Vid omprovet kontrollerade jag favoriten efter omladdning redan i 1.0. Då fanns den kvar genom uppgraderingen. I 1.1 påbörjas skrivningen i IndexedDB direkt på motorer som stöder explicit `commit()`. [Repristestet](../tests/browser/replay.spec.ts) tar bort favoriten och lägger till den igen med omladdning direkt efter vardera ändringen.

### Alla sex nivåer på egna hål

Jag körde [samma jämförelse på sju exporter](EXTENDING.md#låt-alla-sex-datorerna-prova-din-bana) med startfrö 1729 + 104729 × försökets nummer från 0 till 29. Alla spelade från tee som första spelare, med tidigaste slagtid 139 och full sökbudget. Varje cell visar **snittslag inklusive plikt / antal försök i kopp**. Det är 30 försök per bana och nivå, 210 per nivå totalt.

| Hål | Rookie | Casual | Club | Pro | Expert | Master |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Soltemplet | 1,93 / 30 | 1,83 / 30 | 1,50 / 30 | 1,27 / 30 | 1,00 / 30 | 1,00 / 30 |
| Kristallagunen | 2,07 / 30 | 1,87 / 30 | 1,47 / 30 | 1,27 / 30 | 1,00 / 30 | 1,00 / 30 |
| Havsborgen | 3,20 / 30 | 2,17 / 30 | 1,57 / 30 | 1,23 / 30 | 1,00 / 30 | 1,00 / 30 |
| Faraos vik | 3,87 / 30 | 2,40 / 30 | 2,23 / 30 | 2,07 / 30 | 1,87 / 30 | 1,73 / 30 |
| Returen | 3,10 / 30 | 2,40 / 30 | 2,20 / 30 | 1,83 / 30 | 1,87 / 30 | 1,50 / 30 |
| Lyktorna i Krabi | 5,10 / 26 | 3,27 / 30 | 2,57 / 30 | 2,03 / 30 | 1,90 / 30 | 1,70 / 30 |
| Kvällsputten | 1,83 / 30 | 1,80 / 30 | 1,37 / 30 | 1,13 / 30 | 1,00 / 30 | 1,00 / 30 |
| **Alla sju** | 3,01 / 206 | 2,25 / 210 | 1,84 / 210 | 1,55 / 210 | 1,38 / 210 | 1,28 / 210 |

Expert och Master fick samma snitt på fyra av de korta hålen. Båda sänkte samtliga puttar direkt där. Deras kommandon skilde sig i alla 120 paren och Master provade fler slag i simuleringen. På Returen vann Expert fyra par mot Pro, förlorade fem och spelade lika i 21. Skillnaden i totalsumma var ett slag. De fyra avbrutna försöken för Rookie på Lyktorna i Krabi innehöll alla vattenplikt.

[De 1 260 försöken](measurements/1.1/studio-ai.json) innehåller kommandon, resultat och antal simuleringar. Den lokala söktiden per försök har utelämnats eftersom den beror på datorns belastning. Jag läste kommandona igen, simulerade alla 2 362 slag och kontrollerade poäng, vatten, tekniska återställningar och om bollen gick i kopp. Alla 1 260 resultaten stämde. Ingen teknisk återställning behövdes. Jag jämförde även med ett tidigare separat prov av samma sju filer. Försöken gav samma poäng, antal simuleringar och utfall.

```sh
npm run benchmark -- public/examples/temple.ngputt.json public/examples/lagoon.ngputt.json public/examples/keep.ngputt.json docs/examples/faraos-vik.ngputt.json docs/examples/returen.ngputt.json docs/examples/lyktorna.ngputt.json docs/examples/putten.ngputt.json --sv
```

[Terminalprovet](../tests/benchmark.test.ts) använder två filer, varav en innehåller samma hål två gånger. Det jämför fil- och hålnummer, kör om Masters försök på den andra kopian med `holecheck` och kontrollerar att både en trasig fil och en tom bana avvisas innan en tidigare rapport skrivs över. I båda språken gav även trasig JSON, fel formatversion, ett okänt fält och en fil som var en byte för stor rätt felmeddelande i [banprovet för terminalen](../tools/holecheck.ts).

## Visuell kontroll och ljud

[Alla nio hål från tee](TOUR.md) · [Jämför 1.0 och 1.1](GRAPHICS.md) · [Scorekort](screens/1.1/score.jpg) · [Avslutad tour](screens/1.1/final.jpg) · [Tunneln](screens/1.1/tunnel.jpg) · [Bron](screens/1.1/bridge.jpg) · [Byggarens 3D-vy](screens/1.1/studio-gate.jpg)

I en tidigare version hamnade kameran i ett båthus vid vallningen i Stockholm. Jämför [före](screens/1.1/boathouse-before.jpg) och [efter](screens/1.1/boathouse-after.jpg) vid samma tidssteg. [Kameraproven](../tests/scenery.test.ts) följer det riktiga slaget, kontrollerar skymmande dekor och ser till att skuggor och speglingar finns kvar. Samma tester mäter antalet ritgrupper med 240 kvarnar eller lyktor. De följer båtarna i 200 simulerade sekunder och kontrollerar att klockan kan återställas med samma skrovvinkel och svall.

[Materialen](../art/materials/) är lokala WebP-filer. Banor, terräng, föremål, vatten, ljus och animationer byggs i körning. De nya vyerna på välkomstsidan och i editorn är tagna ur spelet. Jag har granskat hur ytor och figurer syns i de valda kamerorna. Ambitionen är mer naturtrogen grafik. Det finns inget objektivt mått på fotorealism i testerna.

Både [Chromium](measurements/1.1/audio-chromium.json) och [WebKit](measurements/1.1/audio-webkit.json) klarade 36 ljudprover med 48 kHz stereo. De omfattar miljöljud, väder, effekter, underlag, vindriktning och tystnad. Web Audio renderade till buffert. Provet mäter varken högtalare eller ljudfördröjning på mobil.

[Pekprovet](../tools/insets.ts) kontrollerade 634 synliga reglage över 56 vyer med simulerade säkra skärmkanter. Sju lägen, åtta storlekar. Samtliga kontrollerade ytor var minst 44 × 44 CSS-pixlar, höll sig innanför kanterna och överlappade inte varandra. Provet omfattar fasta reglage. En rullningsbar panel kan ha fler knappar utanför skärmen.

[WebGL-provet](../tools/resources.ts) gick igenom nio miljöer fyra gånger på tre kvalitetsnivåer i WebKit, totalt 108 visningar i 960 × 600. Efter uppvärmning ökade ingen av de sju undersökta typerna av kvarvarande WebGL-objekt från tidigare visningar på varv tre och fyra jämfört med varv två på samma plats. Det största sammanlagda antalet sådana objekt var 35 på [Låg](measurements/1.1/webgl-low.json), 42 på [Mellan](measurements/1.1/webgl-medium.json) och 42 på [Hög](measurements/1.1/webgl-high.json). Antalet säger inget om GPU-minnet i byte. [Körning med bilder och resursräkning](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52181614287/job/161360202003).

## Uppmätta bildtider

[Senaste omprov med den uppdaterade byggaren](#omprov-av-spel-och-byggare)

WebKit 26 på en iMac 17,1 med macOS 13.7.8, Intel Core i5-6500 3,2 GHz, 32 GB RAM och AMD Radeon R9 M390, 2 GB. Systeminformationen anger grafikkortet. WebKit rapporterar endast `Apple GPU` till testet. [Mätverktyget](../tools/performance.ts) tar tid mellan `requestAnimationFrame`-anrop. Mätningen säger hur ofta webbläsaren anropade spelet. Den mäter inte den fysiska bildskärmens fördröjning.

Varje mätcell anger **medel i ms / 95:e percentil i ms / bilder per sekund**. Varje stillastående prov har 3,2 s uppvärmning och 180 mätintervall. I Krabi användes 79,8 % kraft för hoppet. Ritbuffertens mått hämtades från canvas vid början och slutet av proven. Telefon- och surfplatteformaten använder simulerad skärmstorlek och pixeltäthet på samma Mac.

| Fönster, pixeltäthet och kvalitet | Ritbuffert, px | Meny | Sikte | Hopp |
| --- | --- | --- | --- | --- |
| [1280 × 720, 1×, Auto](measurements/1.1/verified-desktop.json) | 1280 × 720 | 16,66 / 19 / 60,02 | 16,68 / 18 / 59,96 | 16,66 / 18 / 60,03 |
| [390 × 844, 3×, Auto](measurements/1.1/verified-phone.json) | 538 × 1164 | 16,66 / 18 / 60,02 | 16,66 / 18 / 60,02 | 16,72 / 18 / 59,83 |
| [1180 × 820, 2×, Auto](measurements/1.1/verified-tablet.json) | 1628 × 1131 | 16,68 / 18 / 59,96 | 16,68 / 18 / 59,96 | 16,72 / 18 / 59,82 |
| [1280 × 720, 1×, Hög](measurements/1.1/verified-high.json) | 1280 × 720 | 16,68 / 18 / 59,96 | 16,67 / 18 / 60,00 | 16,67 / 18 / 59,98 |

### Hela touren på det första fulltestade 1.1-bygget

[Alla nio miljöer](measurements/1.1/verified-tour.json). Auto, 1280 × 720, pixeltäthet 1. Jag provade siktning och en putt med 32 % kraft från varje tee. Sista kolumnen anger det längsta intervallet på respektive hål. Ritbuffertens mått var 1280 × 720 pixlar vid delprovens mätpunkter.

| Plats | Sikte | Rullande boll | Intervall per prov | Längst, ms |
| --- | --- | --- | ---: | ---: |
| Tylösand | 16,66 / 18 / 60,02 | 16,67 / 18 / 59,98 | 180 + 140 | 25 |
| Stockholm | 16,67 / 18 / 60,00 | 16,66 / 18 / 60,02 | 180 + 180 | 19 |
| Vík | 16,67 / 18 / 59,98 | 16,68 / 18 / 59,96 | 180 + 221 | 26 |
| Kinderdijk | 16,66 / 18 / 60,02 | 16,68 / 18 / 59,97 | 180 + 176 | 19 |
| Madeira | 16,66 / 18 / 60,02 | 16,67 / 18 / 60,00 | 180 + 237 | 19 |
| Wadi Rum | 16,68 / 18 / 59,96 | 16,68 / 19 / 59,97 | 180 + 179 | 19 |
| Kyoto | 16,67 / 18 / 60,00 | 16,65 / 18 / 60,05 | 180 + 198 | 19 |
| Singapore | 16,67 / 18 / 60,00 | 16,67 / 18 / 59,99 | 180 + 176 | 19 |
| Krabi | 16,67 / 18 / 59,98 | 16,66 / 18 / 60,03 | 180 + 193 | 19 |

Av 6 113 intervall var 2 längre än 34 ms. Det längsta var 39 ms. Medelvärdena för de 30 delproven låg på 59,82–60,05 bilder/s. Tiden för sidladdning, miljöbyten, kompilering av grafikprogram under laddning och de första 3,2 sekunderna efter ett byte ligger utanför mätningen. Ett bra medelvärde utesluter inte enstaka hack.

<details>
<summary>Mätning efter ändringen av ritytan</summary>

Följande serie gjordes på [b5c6ac0](https://github.com/Caripson/NEXTGEN-PUTT/commit/b5c6ac0068d6df85c55bac7da42c7d3fe8f96496), före ändringen av knapparnas färger och placering, textbakgrunderna och stödet för skärmläsare.

| Fönster, pixeltäthet och kvalitet | Ritbuffert, px | Meny | Sikte | Hopp |
| --- | --- | --- | --- | --- |
| [1280 × 720, 1×, Auto](measurements/1.1/release-desktop.json) | 1280 × 720 | 18,15 / 25 / 55,10 | 16,95 / 20 / 59,00 | 16,77 / 21 / 59,64 |
| [390 × 844, 3×, Auto](measurements/1.1/release-phone.json) | 538 × 1164 | 16,86 / 20 / 59,31 | 17,13 / 19 / 58,37 | 16,70 / 18 / 59,88 |
| [1180 × 820, 2×, Auto](measurements/1.1/release-tablet.json) | 1628 × 1131 | 17,22 / 19 / 58,06 | 16,67 / 18 / 59,98 | 16,77 / 18 / 59,64 |
| [1280 × 720, 1×, Hög](measurements/1.1/release-high.json) | 1280 × 720 | 16,67 / 19 / 59,98 | 16,67 / 18 / 59,98 | 17,01 / 18 / 58,80 |

#### De nio hålen i följd

[Rådata från samtliga miljöer](measurements/1.1/release-tour.json). Auto, 1280 × 720 och pixeltäthet 1. Här provades siktning och ett slag med 32 % kraft från varje tee. Sista kolumnen avser det längsta intervallet på respektive hål. Ritbufferten var 1280 × 720 vid början och slutet av varje delprov.

| Plats | Sikte | Rullande boll | Intervall per prov | Längst, ms |
| --- | --- | --- | ---: | ---: |
| Tylösand | 16,66 / 18 / 60,02 | 16,78 / 19 / 59,58 | 180 + 139 | 28 |
| Stockholm | 16,66 / 18 / 60,02 | 16,67 / 19 / 59,98 | 180 + 180 | 29 |
| Vík | 16,69 / 20 / 59,92 | 16,74 / 19 / 59,72 | 180 + 231 | 35 |
| Kinderdijk | 16,67 / 18 / 59,98 | 16,70 / 19 / 59,89 | 180 + 175 | 25 |
| Madeira | 16,66 / 18 / 60,02 | 16,66 / 18 / 60,02 | 180 + 242 | 27 |
| Wadi Rum | 16,66 / 19 / 60,02 | 16,68 / 19 / 59,97 | 180 + 179 | 27 |
| Kyoto | 16,67 / 19 / 60,00 | 16,65 / 19 / 60,06 | 180 + 197 | 24 |
| Singapore | 16,71 / 19 / 59,84 | 16,64 / 19 / 60,09 | 180 + 176 | 26 |
| Krabi | 16,67 / 19 / 60,00 | 16,66 / 19 / 60,04 | 180 + 192 | 25 |

Bland de 6 112 intervallen var 17 längre än 34 ms. Det längsta var 154 ms. Medelvärdena för de 30 delproven låg på 55,10–60,09 bilder/s. Start, byte av miljö, kompilering av grafikprogram under laddning och de första 3,2 sekunderna efter ett byte ligger utanför mätningen. Enstaka hack förekommer även när medelvärdet ligger nära 60.

Jag upprepade provet med Auto, 1280 × 720, på samma bygge. [Första omprovet](measurements/1.1/release-desktop-1.json) gav 59,94 bilder/s för menyn och högst 20 ms mellan anropen. [Andra omprovet](measurements/1.1/release-desktop-2.json) gav 59,68 bilder/s och högst 31 ms. Det långa intervallet på 154 ms i första serien har inte uteslutits. Flera andra program var igång på datorn under mätningarna.

</details>

<details>
<summary>Första mätserien och omprov på ett tidigare spelbygge</summary>

| Fönster, pixeltäthet och kvalitet | Ritbuffert, px | Meny | Sikte | Hopp |
| --- | --- | --- | --- | --- |
| [1280 × 720, 1×, Auto](measurements/1.1/webkit-desktop-1280x720-dpr1-auto.json) | 1280 × 720 | 16,67 / 19 / 59,98 | 16,67 / 18 / 60,00 | 16,72 / 19 / 59,82 |
| [390 × 844, 3×, Auto](measurements/1.1/webkit-phone-390x844-dpr3-auto.json) | 538 × 1164 | 16,67 / 19 / 60,00 | 16,68 / 18 / 59,96 | 16,71 / 19 / 59,83 |
| [1180 × 820, 2×, Auto](measurements/1.1/webkit-tablet-1180x820-dpr2-auto.json) | 1628 × 1131 | 16,77 / 19 / 59,62 | 17,04 / 20 / 58,67 | 17,02 / 21 / 58,77 |
| [1280 × 720, 1×, Hög](measurements/1.1/webkit-high-1280x720-dpr1-high.json) | 1280 × 720 | 17,40 / 22 / 57,47 | 16,66 / 19 / 60,02 | 16,98 / 21 / 58,91 |

#### De nio hålen i följd

[Rådata från samtliga miljöer](measurements/1.1/webkit-tour-1280x720-dpr1-auto.json). Auto, 1280 × 720 och pixeltäthet 1. Här provades siktning och ett slag med 32 % kraft från varje tee. Sista kolumnen avser det längsta intervallet på respektive hål.

| Plats | Sikte | Rullande boll | Intervall per prov | Längst, ms |
| --- | --- | --- | ---: | ---: |
| Tylösand | 16,68 / 19 / 59,96 | 16,67 / 18 / 59,98 | 180 + 140 | 24 |
| Stockholm | 16,67 / 18 / 60,00 | 16,78 / 18 / 59,61 | 180 + 178 | 46 |
| Vík | 16,67 / 19 / 59,98 | 16,67 / 18 / 59,99 | 180 + 233 | 27 |
| Kinderdijk | 16,67 / 19 / 60,00 | 17,57 / 19 / 56,91 | 180 + 166 | 61 |
| Madeira | 16,67 / 18 / 59,98 | 16,67 / 18 / 59,98 | 180 + 177 | 19 |
| Wadi Rum | 16,85 / 18 / 59,35 | 16,67 / 19 / 60,00 | 180 + 180 | 37 |
| Kyoto | 16,76 / 18 / 59,68 | 16,67 / 18 / 59,98 | 180 + 198 | 45 |
| Singapore | 17,13 / 20 / 58,38 | 16,66 / 18 / 60,03 | 180 + 176 | 76 |
| Krabi | 17,23 / 18 / 58,05 | 16,66 / 18 / 60,01 | 180 + 193 | 74 |

Bland de 6 043 uppmätta intervallen var 24 längre än 34 ms. Det längsta var 103 ms. Medelvärdena för de 30 delproven låg på 56,91–60,03 bilder/s. Start, byte av miljö, kompilering av grafikprogram och de första 3,2 sekunderna efter ett byte ligger utanför mätningen.

Jag upprepade [tourprovet](measurements/1.1/repeat-webkit-tour-1280x720-dpr1-auto.json) och [Krabi på Hög](measurements/1.1/repeat-webkit-high-1280x720-dpr1-high.json). Av ytterligare 4 007 intervall var 8 längre än 34 ms. Det längsta var 100 ms. Medelvärdena för de 21 delproven låg på 57,95–60,08 bilder/s. I Kinderdijk gick den rullande bollen från 56,91 till 59,99 bilder/s och det längsta intervallet på hålet från 61 till 19 ms. Enstaka hack förekommer även när medelvärdet ligger nära 60.

Bildtidsserierna mättes på [bygget före länkningen av bonusfiler](https://github.com/Caripson/NEXTGEN-PUTT/commit/740bd89f6559b84cd9d0abfb938e12ff9e6ec400). Fysiken och originalbanorna är oförändrade. I det nya bygget tillkom bland annat en separat ritning av editorns rutnät. Jag använde [jämförelseverktyget](../tools/compare.ts) efter att bonuslänkarna och rutnätet lagts till på [b5c6ac0](https://github.com/Caripson/NEXTGEN-PUTT/commit/b5c6ac0068d6df85c55bac7da42c7d3fe8f96496). WebKit ritade huvudmenyn och nio hålförhandsvisningar vid samma animationstid på Hög i 1140 × 670. Alla 7 638 000 jämförda bildpunkter var lika. Menytextens färg och placering ändrades därefter. Detta jämför bildinnehåll. Det verifierar inte identisk bildtid.

</details>

### 240 delar i byggaren

Jag gjorde ett prov på Faraos vik med 240 delar. Jag importerade hålet och jämförde alla delar efter export. I planläget ändrades ritningen vid markering och förflyttning eller med cirka 270 ms mellanrum när inget hände. Varje mätcell anger **medel i ms / 95:e percentil i ms / bilder per sekund**. Provet tog en bild mellan delproven för plan, 3D och sikte.

| Fönster, pixeltäthet och kvalitet | Plan | Panorera | 3D | Rotera | Sikte | Rullning |
| --- | --- | --- | --- | --- | --- | --- |
| [1280 × 720, 1×, Auto](measurements/1.1/verified-studio-desktop.json) | 16,68 / 18 / 59,97 | 16,68 / 19 / 59,96 | 16,88 / 18 / 59,24 | 16,68 / 18 / 59,97 | 16,68 / 18 / 59,97 | 16,66 / 18 / 60,03 |
| [390 × 844, 3×, Auto](measurements/1.1/verified-studio-phone.json) | 16,67 / 19 / 60,00 | 16,68 / 19 / 59,97 | 16,73 / 19 / 59,78 | 17,05 / 21 / 58,64 | 17,02 / 21 / 58,77 | 16,94 / 20 / 59,04 |
| [1180 × 820, 2×, Auto](measurements/1.1/verified-studio-tablet.json) | 19,30 / 21 / 51,80 | 16,81 / 21 / 59,49 | 16,78 / 19 / 59,58 | 16,74 / 19 / 59,75 | 16,67 / 19 / 60,00 | 16,80 / 19 / 59,54 |

Av 4 129 intervall var 14 längre än 34 ms. Det längsta var 446 ms. Medelvärdena för de 18 delproven låg på 51,80–60,03 bilder/s. Under rörelse i editorvyerna noterades omritning i 1 440 av 1 440 intervall. Se bilder från [plan](screens/1.1/limit-plan.jpg), [3D](screens/1.1/limit-inspection.jpg) och [sikte](screens/1.1/limit-aim.jpg).

Det längsta avbrottet inträffade i stillastående planvy på 1180 × 820. Systemverktyget `pmset -g therm` rapporterade `CPU_Speed_Limit` på 77 före surfplatteserien och 80 efter den. Den senaste minutens genomsnittliga belastning (`uptime`) var 49,24 vid start på den fyrkärniga datorn. Det går inte att fastställa orsaken till det enskilda avbrottet. Vid [en separat omkörning](measurements/1.1/independent-studio-tablet.json) med samma hål, upplösning, pixeltäthet och kvalitet var `CPU_Speed_Limit` 100 både före och efter. Planvyn gav då 59,99 bilder/s, 18 ms vid 95:e percentilen och som längst 26 ms. Panorering gav 59,75 bilder/s och rotation i 3D gav 60,02. Det längsta intervallet i den nya serien var 37 ms vid en rullande boll. Omkörningen ingår inte i tabellen.

#### Effekten av att byta ut ritytan

Jag körde också [ett dragprov](../tools/drag.ts) på samma bana med 240 delar. Pekaren trycks ned på arbetsytan i Playwright. Efter låst pekare genereras en rörelse per bildanrop så att kommunikationen med testverktyget inte styr frekvensen. I ritläget flyttas banan. I 3D roteras kameran. Provet räknar också intervall där WebGL tog bort föregående färgbild. Det mäter arbetet vid en pågående rörelse. Finger, verklig skärm och deras fördröjning ingår inte.

När den högupplösta genomskinliga ritytan ritades om blev WebKit på denna Mac långsamt i de två tätare skärmformaten. Ett separat försök där jag utelämnade 2D-lagret gav normala intervall vid samma antal delar. I den nya versionen ritar [grafikkortet rutnätet](../src/render/grid.ts). [Vektorgrafik](../src/editor/guides.ts) visar markörer, förhandsvisningar, vald del och fästpunkter. Båda använder koordinater från 3D-kameran. [Ett prov](../tests/browser/framing.spec.ts) flyttar en 128 meter lång bana på en skärm i telefonformat och jämför startpunkt, flagga och rutnät i pixlar.

Tabellen jämför 240 intervall per rörelse utan skärmbilder mellan delproven. Varje mätcell anger **anrop/s, 95:e percentilen i ms och längsta intervall i ms**. Kolumnerna Före avser [894bc50](https://github.com/Caripson/NEXTGEN-PUTT/commit/894bc501ff9151e387795b04d6e875d7d1ebb584). Efter avser [det nya spelbygget](https://github.com/Caripson/NEXTGEN-PUTT/commit/b5c6ac0068d6df85c55bac7da42c7d3fe8f96496). Klicka på ett värde för att läsa hela mätserien.

| Storlek | Rörelse | Före | Efter | Omritningar efter |
| --- | --- | ---: | ---: | ---: |
| 1280 × 720, 1× | Panorera | [59,99 / 18 / 20](measurements/1.1/before-desktop.json) | [60,02 / 18 / 21](measurements/1.1/after-desktop.json) | 240 av 240 |
| 1280 × 720, 1× | Rotera 3D | [59,97 / 18 / 21](measurements/1.1/before-desktop.json) | [59,49 / 19 / 27](measurements/1.1/after-desktop.json) | 240 av 240 |
| 390 × 844, 3× | Panorera | [17,89 / 57 / 459](measurements/1.1/before-phone.json) | [59,97 / 19 / 26](measurements/1.1/after-phone.json) | 240 av 240 |
| 390 × 844, 3× | Rotera 3D | [25,80 / 41 / 51](measurements/1.1/before-phone.json) | [59,75 / 19 / 28](measurements/1.1/after-phone.json) | 240 av 240 |
| 1180 × 820, 2× | Panorera | [19,86 / 53 / 452](measurements/1.1/before-tablet.json) | [59,99 / 19 / 29](measurements/1.1/after-tablet.json) | 240 av 240 |
| 1180 × 820, 2× | Rotera 3D | [23,69 / 46 / 47](measurements/1.1/before-tablet.json) | [59,51 / 19 / 30](measurements/1.1/after-tablet.json) | 240 av 240 |

Av 1 440 intervall under rörelse var 960 längre än 34 ms i det första provet och 0 i det nya. De här körningarna gjordes i följd på samma dator med andra program igång. Den övriga belastningen varierade.

Vid ytterligare ett prov med det nya bygget var 0 av 1 440 längre än 34 ms. Här är tiderna för panorering och rotation i samma ordning.

- 1280 × 720, 1× · [59,97 / 18 / 19](measurements/1.1/repeat-desktop.json) respektive [60,00 / 18 / 19](measurements/1.1/repeat-desktop.json)
- 390 × 844, 3× · [60,00 / 19 / 19](measurements/1.1/repeat-phone.json) respektive [60,02 / 18 / 19](measurements/1.1/repeat-phone.json)
- 1180 × 820, 2× · [60,00 / 18 / 23](measurements/1.1/repeat-tablet.json) respektive [60,02 / 18 / 19](measurements/1.1/repeat-tablet.json)

För att upprepa mätningen i telefonformat, [starta produktionsbygget](PUBLISHING.md#from-a-clean-checkout) på port 4187 och kör följande kommando på samma dator.

```sh
CAPACITY=1 PAN=1 WIDTH=390 HEIGHT=844 DPR=3 SAMPLES=240 npm run perf
```

#### Första mätningen med stillastående kamera

Följande värden är från [bygget före ändringen](https://github.com/Caripson/NEXTGEN-PUTT/commit/894bc501ff9151e387795b04d6e875d7d1ebb584). De visar varför det behövdes ett separat prov under rörelse.

I [provet vid delgränsen](../tools/capacity.ts) har jag fyllt ut Faraos vik till 240 delar, varav 61 palmer. WebKit importerade filen i Course Studio. En ny export hade samma delar och nytt id. I varje format mättes ritläget, 3D-inspektion och sikte i 240 bildintervall vardera efter uppvärmning. Därefter provades ett slag med 32 % kraft. Auto på samma Mac. Telefon och surfplatta avser webbläsarstorlekar.

Tabellen visar bilder/s följt av 95:e percentilen i ms. Sista kolumnen visar det längsta intervallet i respektive serie.

| Storlek | Ritläge | 3D | Sikte | Rullande boll | Längst, ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| [1280 × 720, 1×](measurements/1.1/capacity-desktop.json) | 59,99 / 18 | 59,97 / 18 | 59,99 / 18 | 59,99 / 18 | 28 |
| [390 × 844, 3×](measurements/1.1/capacity-phone.json) | 60,00 / 19 | 59,96 / 19 | 60,05 / 19 | 57,34 / 18 | 135 |
| [1180 × 820, 2×](measurements/1.1/capacity-tablet.json) | 60,00 / 21 | 58,64 / 20 | 59,26 / 20 | 58,12 / 23 | 81 |

Av 2 679 bildintervall var 7 längre än 34 ms. [Ritläge](screens/1.1/limit-plan.jpg) · [Inspektion](screens/1.1/limit-inspection.jpg) · [Slagläge](screens/1.1/limit-aim.jpg). Resultatet gäller just denna fördelning av föremål. En annan blandning av delar kan ge en annan belastning.

När spelaren inte rör vid ritvyn ritas WebGL-scenen om först vid en ändring eller efter drygt 270 ms. Värdet i kolumnen Ritläge är därför anropsfrekvensen i webbläsaren. I 3D, sikte och under slag ritar spelet vid varje bildanrop.

I första mätningen sparade jag skärmbilder mellan delproven. Intervallet på 135 ms låg först i slaget i telefonformat. Vid omprov utan bilder var motsvarande intervall 54 ms och medelvärdet när bollen rullade 58,31 bilder/s. Bland de ytterligare 2 686 intervallen var 7 längre än 34 ms, som mest 60 ms. En enskild upprepning visar inte orsaken till variationen. [Dator](measurements/1.1/capacity-repeat-desktop.json) · [Telefonformat](measurements/1.1/capacity-repeat-phone.json) · [Surfplatteformat](measurements/1.1/capacity-repeat-tablet.json).

[Ett prov med båda slagen](../tests/studio-examples.test.ts) jämför Faraos vik med 22 delar och med 240. Bollens position, rotation och händelser stämde hela vägen till kopp.

### Tid tills det går att börja

[Startprovet](../tools/loading.ts) kördes i WebKit på samma iMac, 1180 × 820, pixeltäthet 1 och Auto. Det öppnar fyra adresser med nya webbläsarprofiler över en lokal HTTP-server. Det tar tid från navigeringens början till det andra bildanropet där respektive kontroll har mått på sidan. För guiden inväntas även den avkodade bilden och nästa bildanrop. Vid menyn provade jag sedan att öppna Snabbspel och kontrollerade att kraftreglaget syntes. System- och drivrutinscache kan vara varma även i en ny profil. Övriga program på datorn var igång.

Värdena är millisekunder i tre körningar. I utgåvan ligger Faraos vik till grund för match- och editorvyerna. I provklonen är det Över ån. De två första kolumnerna med tider gäller samma vyer i båda fallen.

| Bygge | Startknapp med omslagsbild | Snabbspel i menyn | Starta match | Redigeringsyta |
| --- | ---: | ---: | ---: | ---: |
| [Utgåvan](measurements/1.1/loading.json) | 669 / 803 / 1008 | 2911 / 2817 / 2871 | 2788 / 2807 / 3238 | 2221 / 2415 / 1957 |
| [Provklonen](measurements/1.1/loading-example.json) | 787 / 670 / 1405 | 2740 / 2676 / 3568 | 3306 / 4580 / 4866 | 2915 / 3366 / 4054 |

I provklonen mättes redigeringsytans bredd på den gamla HTML-ytan. Verktyget läser nu skärmrektangeln för både HTML och SVG.

Vid ett tidigare försök med Över ån kördes även en separat WebKit-svit på datorn. Ett kontrollsteg med 5 s tidsgräns hann inte se banväljaren. Med svitens vanliga gräns 45 s tog det 19,90 s från påbörjat simulerat tryck till klar matchknapp, räknat med testförarens klocka. I den separata mätningen ovan tog de tre matchöppningarna 3,31–4,87 s enligt webbläsaren. Mätpunkterna skiljer sig åt. Detta visar variationen på den här datorn. Siffrorna förutsäger inte laddningstid via internet eller prestanda på iPhone.

## Bygge och webbläsare

### Slutkontroll av 1.1

Jag klonade [versionen med det nya biblioteket](https://github.com/Caripson/NEXTGEN-PUTT/commit/cc3d1d453762a7f8e649d61f88f1477cccdab540) från GitHub på macOS med Node.js 22.17.0 och npm 11.7.0. Installationen med `npm ci` rapporterade inga kända sårbarheter. **86 av 86 tester** gick igenom, liksom de båda typkontrollerna, ESLint, licenskontrollen och två produktionsbyggen. Jag genererade också om banorna och schemat. Git visade inga ändringar efter körningen. [CI på GitHub](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52190531058) gick igenom.

| Bas | Filer | Totalt, byte | JS-filer | Summa JS med gzip, byte | WebKit-flöden ur uppackade zip-filer |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/` | 195 | 12 619 970 | 27 | 371 222 | 14 av 14 |
| `/NEXTGEN-PUTT/` | 195 | 12 622 058 | 27 | 371 408 | 14 av 14 |

Jag packade upp arkiven i nya mappar och startade en statisk HTTP-server för varje bas. [Distributionsprovet](../tools/deployment.ts) hämtade alla 195 filer från vardera servern. De stämde byte för byte med byggena. Storlekarna inkluderar även filer som bara laddas på begäran. Vite varnade för storleken på Three.js, 501 kB före och 126 kB efter gzip. Det biblioteket hämtas först när spelaren öppnar spelet.

I klonens mapp körde jag följande kommando med `GAME_URL` satt till respektive server och bas. Utöver de tolv flödena från `npm run smoke` provade WebKit både import av en lågt liggande green och en bana på 128 meter i telefonformat.

```sh
npx playwright test smoke welcome library objects exchange:114 framing --project=webkit
```

Jag upprepade [uppgraderingen från 1.0](../tools/upgrade.ts) med det nya rotbygget på samma ursprung i WebKit 26 och Chromium 141. I båda motorerna låg den verifierade banan kvar oförändrad. Favoritreprisen gick att spela igen och det avbrutna slaget räknades exakt en gång.

I [den fulla webbläsarkörningen](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52190530613) gick **40 av 40 flöden** igenom i [Chromium 141](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52190530613/job/161388946145) med SwiftShader och **39 av 39 tillämpliga** i [WebKit 26](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52190530613/job/161388946043). Det extra provet styr två samtidiga pekpunkter med ett Chromium-specifikt protokoll. Båda motorerna kontrollerade 195 filer under `/NEXTGEN-PUTT/`, spelade nio hål med två människoplatser och en dator, återupptog matchen efter två omladdningar och klarade 36 ljudprov vardera. Playwright styrde människoplatserna. [Flöden och tider](BROWSER_RESULTS-1.1.md).

Vid panorering i WebKit visade de tre första bilderna en förflyttning på 7 × 7 pixlar. I de två följande bilderna stämde båda koordinaterna efter 475 respektive 793 ms. I Chromium stämde båda redan på de första två bilderna efter 349 och 454 ms. Bilderna omfattar även läsningen från webbläsaren. [Fördröjningen mellan markeringar och rutnät](#avvikelser-under-arbetet) kan fortfarande synas under en rörelse.

### Omprov av spel och byggare

Jag upprepade [bildtidsproven](#uppmätta-bildtider) med Auto i WebKit 26 på samma iMac. Telefon- och surfplatteformat är emulerade. Tabellen grupperar mätningar per scenario. Ett spann visar lägsta och högsta värdet för delproven i raden. Längst gäller ett enskilt intervall mellan bildanrop. Mätningen avser spel efter uppvärmning. Den omfattar varken laddning eller byte av miljö.

| Scenario | Intervall | Medel, ms | P95, ms | Bilder/s | Längst, ms | Över 34 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Sikte och rullning på nio hål](measurements/1.1/library-tour.json), 1280 × 720, 1× | 3 313 | 16,64–17,13 | 18–24 | 58,37–60,08 | 67 | 4 |
| [Meny, sikte och hopp i Krabi](measurements/1.1/library-phone.json), 390 × 844, 3× | 697 | 16,66–16,72 | 18–19 | 59,83–60,02 | 45 | 3 |
| [Full byggare](measurements/1.1/library-studio.json), 1180 × 820, 2×, stilla ritvy | 240 | 16,66 | 21 | 60,02 | 32 | 0 |
| Panorera i ritvy | 240 | 16,80 | 20 | 59,51 | 43 | 1 |
| Inspektera i 3D | 240 | 16,67 | 19 | 60,00 | 22 | 0 |
| Vrid 3D-vyn | 240 | 16,66 | 19 | 60,02 | 33 | 0 |
| Sikta | 240 | 16,81 | 19 | 59,49 | 35 | 1 |
| Rullande boll | 176 | 16,80 | 19 | 59,54 | 42 | 2 |

Jag satte kraften till 32 % på originalhålen och i det fulla bygget samt 79,8 % för hoppet i telefonformat. De två intervallen på 67 ms inföll vid siktning i Vík och Singapore. Ritbufferten var 1280 × 720 respektive 538 × 1164 vid mätpunkterna i de två första serierna. I byggaren ändrades den från 1475 × 1025 till 1215 × 844 i stilla ritvy och till 1628 × 1131 under panorering. Den låg kvar på det sista värdet i övriga prov. Systemets `CPU_Speed_Limit` före och efter respektive körning var 88 och 80 för touren, 77 och 77 för Krabi samt 80 och 86 för byggaren.

Jag importerade och exporterade provhålet med [240 delar](#240-delar-i-byggaren) före provspelet. Alla delar var oförändrade. WebGL ritade under vart och ett av de 240 intervallen vid panorering och alla 240 vid rotation. I stilla ritvy kan samma bild ligga kvar mellan bildanrop. Pekrörelsen är syntetisk.

[Jag jämförde](../tools/compare.ts) också huvudmenyn och förhandsvisningarna i lokal match på [bygget före biblioteksändringen](https://github.com/Caripson/NEXTGEN-PUTT/commit/c541cc84cf4bc8a30bec1df6fd1b7d5b624c4d95) och slutbygget. Med samma animationstid på Hög i 1140 × 670 var alla 7 638 000 jämförda bildpunkter identiska i WebKit. Den animerade menyn prövas separat.

[Den nya kontrollen av skärmkanter och WebGL](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52190530613/job/161388945796) omfattade åter 634 reglage i 56 vyer utan rapporterade fel. Efter uppvärmning ökade antalet kvarvarande WebGL-objekt från tidigare visningar inte för någon av de sju undersökta typerna. Under fyra varv genom de nio miljöerna var som mest 35 sådana objekt kvar på [Låg](measurements/1.1/library-webgl-low.json), 42 på [Mellan](measurements/1.1/library-webgl-medium.json) och 42 på [Hög](measurements/1.1/library-webgl-high.json).

<details>
<summary>Tidigare byggen och bilder från webbläsarproven</summary>

En ny klon av [spelbygget](https://github.com/Caripson/NEXTGEN-PUTT/commit/f5a6eb0d43d44cbc3ef8982125d09c668055518d) från GitHub på macOS använde Node.js 22.17.0, npm 11.7.0, låsfil och `npm ci`. Alla 85 Node-tester, typkontrollerna, ESLint, beroendelicenserna och två produktionsbyggen gick igenom. Omgenerering av banor och schema lämnade den klonade källan ren. npm:s granskning vid installation rapporterade inga kända sårbarheter. [CI på GitHub](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52181615132) gick också igenom.

Nästa steg ändrade bara [terminalverktyg och deras tester](https://github.com/Caripson/NEXTGEN-PUTT/compare/f5a6eb0d43d44cbc3ef8982125d09c668055518d...2f3f6bee58c2b0763cd009b70862b52fb5976eac). I en ny klon av [den versionen](https://github.com/Caripson/NEXTGEN-PUTT/commit/2f3f6bee58c2b0763cd009b70862b52fb5976eac) gick alla **86 tester** igenom, inklusive det nya provet med importerade spellistor. [CI körde även denna version](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52185381410). Jag jämförde resultaten från båda produktionsbyggena med de redan testade mapparna. Varje fil var identisk byte för byte. En ny körning av de 180 försöken på Faraos vik gav exakt samma slagkommandon och resultat.

| Bas | Filer | Totalt, byte | JS-filer | Summa JS med gzip, byte | WebKit-flöden ur uppackade zip-filer |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/` | 195 | 12 618 642 | 27 | 371 185 | 11 av 11 |
| `/NEXTGEN-PUTT/` | 195 | 12 620 735 | 27 | 371 375 | 11 av 11 |

Jag jämförde alla filer i vardera uppackat arkiv med bygget och hämtade dem över en lokal statisk server med [distributionsprovet](../tools/deployment.ts). Flödena omfattade välkomstsida, språk, provputt, importer, exempel, worker, ljudaktivering och återupptagning. Även filer som hämtas senare ingår i summan. Vite varnar för storleken på Three.js, 501 kB före och cirka 126 kB efter gzip. Den laddas vid spelstart.

I den [fulla körningen på GitHub](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52181614287) hämtade båda motorerna hela underkatalogbygget och fick 195 identiska filer. Chromium 141 med SwiftShader klarade 39 av 39 flöden. WebKit 26 klarade 38 av 38 tillämpliga flöden. Provet som skickar två samtidiga pekpunkter genom DevTools-protokollet är begränsat till Chromium. Varje motor spelade en verklig niohålsmatch via gränssnittet med två människoplatser, en dator, överlämningar och två omladdningar. Testföraren skötte inmatningen även för människoplatserna. Båda ljudproven kördes också på GitHub.

Bilder från samma Chromiumkörning visar [slagvyn i 320 pixlars bredd](screens/1.1/play-320.jpg), [en palmlund målad med penseln](screens/1.1/grove.jpg), [en ny U-bana](screens/1.1/uturn.jpg), [ombyggt Krabi med en kvarnport](screens/1.1/mill.jpg), [åtta spelare](screens/1.1/score-eight.jpg), [en repris](screens/1.1/replay.jpg) och [försöket i Slå det där!](screens/1.1/challenge.jpg).

</details>

### Avvikelser under arbetet

- [WebKit i Ubuntu](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52176443034/job/161343486795) fångade [en bild under panorering](screens/1.1/grid-transition.png) där markörerna redan flyttats 18 pixlar och rutnätet bara 7. Det nya [bildprovet](../tests/browser/framing.spec.ts) kräver två bilder i följd efter draget med högst en pixels fel på båda axlarna. Det testar också återställningen. Vid [ett omprov](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52178623708/job/161350496074) stämde båda koordinaterna på de två första bilderna efter 65 och 137 ms. [Vid ett annat](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52179736476/job/161354072351) stod rutnätet kvar i tre bilder innan förflyttningen 19 × 18 pixlar syntes på två efterföljande bilder efter 463 och 780 ms. I [en senare körning](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52181614287/job/161360202222) syntes först 11 × 10 pixlar i två bilder, sedan hela rörelsen i båda bilderna efter 294 och 520 ms. Tiderna omfattar även läsningen av skärmbilderna. Det går att se förskjutning mellan WebGL och SVG under rörelse på en långsam enhet.
- Två [Chromiumprov](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52176443034/job/161343486898) med [samma kontroll](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52178623708/job/161350496487) fick två på resultaträknaren efter ett tangentbordsslag. I den första körningens felbild var avståndet åter 13,8 m, precis som vid start. Den exakta kraften saknades i loggen. [Provet](../tests/browser/matrix.spec.ts) läser nu kommandot ur matchens journal vid första släppet. Det kontrollerar att ett andra släpp aldrig höjer kommandonumret, gör om simuleringen med samma vindfrö och jämför resultatet med sparad poäng och position efter paus. I [fyra lokala försök](measurements/1.1/keyboard.json) registrerades ett enda kommando per försök. Chromium gav 68,67 % kraft vid ett av släppen. Bollen gick i vattnet och fick en plikt. Räknaren visade två och bollen låg på startplatsen. De tre slagen som stannade på banan kostade ett vardera.
- [En tidigare Chromiumkörning](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52171755174/job/161328252453) klarade 38 av 39 flöden. I ett prov gick datorns första slag genom grottan direkt i kopp innan testet hade tryckt på snabbspolning. Playwright rapporterade att knappen flyttade sig. Den var olika bred under planering, sikte och putt. I det nya bygget har knappen fast utrymme för texten. Kameran tar hänsyn till knappen när den beräknar den fria ytan. [Sex datorer i följd](../tests/browser/levels.spec.ts) ger tid att kontrollera intryckt läge, nytt namn och oförändrad knappgeometri. [Grottprovet](../tests/browser/objects.spec.ts) kräver spel och verifierad export i normal hastighet. [En separat granskning](measurements/1.1/speed-control.json) kontrollerade knappens yta i 13 skärmformat på svenska och engelska. I alla 26 fallen syntes hela knappen. Den var minst 44 pixlar hög och gick att nå utan att något annat reglage låg ovanpå den.
- I ett lokalt prov med Chromium och programvarurendering på en belastad Mac hann inte en kontroll av synliga markörer bli klar på fem sekunder efter rotation. Start och flagga syntes på skärmbilden. Med svitens vanliga gräns på 45 sekunder per kontroll gick hela [provet med rotation, panorering och val av startplatta](../tests/browser/framing.spec.ts) igenom på 20,3 s. Samma pixelkrav gäller i båda fallen.

## Det som återstår på fysisk hårdvara

Målen är 60 bilder/s på moderna datorer och stabila 30 bilder/s på iPhone och iPad. Ingen fysisk iPhone eller iPad fanns tillgänglig. Prova på en telefon och en surfplatta i Safari utan helskärm. Växla mellan stående och liggande, ladda ett slag och avbryt med andra fingret, byt flik, prova högtalare och hörlurar, importera från Filer och spela en längre runda. Slå på **Inställningar → Spel → Mät bildtid** för siktning och bollrörelse. [Så fungerar mätningen i Safari](QA.md#mät-i-en-vanlig-safari-flik).

Testa separat att dra och zooma i Course Studio på ett stort hål med penseln och både 3D och ritläge. Den inbyggda bildtidsmätaren är avsedd för själva spelet. Anteckna enhetsmodell, iOS- eller iPadOS-version, kvalitetsläge, orientering och speltid. Prova på nytt efter en längre stund för att fånga effekten av värme och minnestryck.

På denna Mac har hårdvaruaccelererad Chromium tidigare förlorat WebGL-kontexten. Under en längre serie högupplösta förhandsbilder med täta storleksbyten i WebKit uppstod också en kontextförlust och macOS skrev rapporter om GPU-omstart. Orsaken är inte fastställd. Bildverktyget kontrollerar nu kontext och kontrast före varje skrivning och använder programvarurendering som standard. Återställning efter en framkallad kontextförlust ingår i webbläsartesterna. Det räcker inte för att utesluta framtida drivrutinsproblem.
