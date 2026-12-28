# Webbläsartester för NEXTGEN PUTT 1.2

[Samlat protokoll](QA-1.2.md) · [Kör testerna själv](PUBLISHING.md) · [Testat spelbygge](https://github.com/Caripson/NEXTGEN-PUTT/commit/cac80bf8adb9a0a4e570966d9b4153aedbff9511) · [GitHub Actions](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52394815548)

Chromium klarade 88 prov. WebKit klarade alla 86 som kan köras med den motorn. De två övriga använder Chromiums protokoll för samtidiga pekpunkter. Båda motorerna provar avbrott och släpp via pekhändelser.

Proven kördes på Ubuntu 24.04 med en statisk server under `/NEXTGEN-PUTT/` och programvarurendering. Chromium kördes i två grupper, WebKit i en. Varje grupp hade en testprocess och inga automatiska omförsök. Varje länk går till det körda provet. Tiderna omfattar hela testförloppet inklusive laddning, interaktion och kontroll. De ska inte användas för att uppskatta spelets bildfrekvens.

| Flöde | Chromium 141 | WebKit 26 |
| --- | ---: | ---: |
| [Snabbspel räknar ned efter reprisen och byter från Krabi till Tylösand en gång](../tests/browser/advance.spec.ts#L42) | Godkänd · 33,8 s | Godkänd · 17,4 s |
| [Stanna kvar, spela om och gå vidare med automatiken avstängd](../tests/browser/advance.spec.ts#L70) | Godkänd · 41,0 s | Godkänd · 16,9 s |
| [En sparad spellista behåller poäng, frö och hålordning](../tests/browser/advance.spec.ts#L117) | Godkänd · 27,5 s | Godkänd · 15,6 s |
| [Bygg en runda, ändra en av två kopior, återställ utkastet och spela den exporterade ordningen](../tests/browser/arranger.spec.ts#L76) | Godkänd · 1,0 min | Godkänd · 12,1 s |
| [Rotera skärmen, byt ett hål och spara en kopia av en svensk lista med 27 hål](../tests/browser/arranger.spec.ts#L143) | Godkänd · 23,2 s | Godkänd · 6,6 s |
| [Ladda om mitt i redigeringen av ett hål, ersätt det på en telefon och dela rundan](../tests/browser/arranger.spec.ts#L208) | Godkänd · 14,2 s | Godkänd · 5,3 s |
| [Öppna båda färdiga rundorna som egna projekt och som namngivna lokala matcher](../tests/browser/arranger.spec.ts#L304) | Godkänd · 32,6 s | Godkänd · 8,6 s |
| [Koppla ihop två ändar med olika nivå och bredd på pekskärm](../tests/browser/connect.spec.ts#L9) | Godkänd · 1,2 min | Godkänd · 15,1 s |
| [Rita, forma om, rotera skärmen, ångra, exportera och spela](../tests/browser/drawing.spec.ts#L7) | Godkänd · 31,3 s | Godkänd · 7,9 s |
| [Rita ett helt hål i ett drag, jämför varianter och ångra ett nytt streck](../tests/browser/drawing.spec.ts#L97) | Godkänd · 27,4 s | Godkänd · 7,6 s |
| [Välj exempelhål, dela länken och behåll spelordningen i en lokal match](../tests/browser/examples.spec.ts#L14) | Godkänd · 40,2 s | Godkänd · 12,0 s |
| [Gör om en hämtning och avbryt innan en kopia sparas](../tests/browser/examples.spec.ts#L116) | Godkänd · 32,6 s | Godkänd · 11,0 s |
| [Behåll grafiken för samma hål från inbjudan till utslag och byt vid nytt hål](../tests/browser/examples.spec.ts#L167) | Godkänd · 40,3 s | Godkänd · 9,0 s |
| [Spellista med åtta platser och sex datornivåer genom export och import](../tests/browser/exchange.spec.ts#L8) | Godkänd · 1,2 min | Godkänd · 20,7 s |
| [Spela under en bro och genom en låg tunnel på en importerad bana](../tests/browser/exchange.spec.ts#L71) | Godkänd · 39,3 s | Godkänd · 13,2 s |
| [Importera en spelbar green precis ovanför vattnet](../tests/browser/exchange.spec.ts#L114) | Godkänd · 25,2 s | Godkänd · 8,9 s |
| [Telefonens ritvy, 3D och fullt drag på en 128 meter lång bana](../tests/browser/framing.spec.ts#L161) | Godkänd · 41,1 s | Godkänd · 12,6 s |
| [Öppna äldre sparfiler, ändra en grotta i grupp och återanvänd den](../tests/browser/groups.spec.ts#L12) | Godkänd · 1,5 min | Godkänd · 21,3 s |
| [Sök i lager, markera flera delar och flytta eller fördela dem](../tests/browser/groups.spec.ts#L136) | Godkänd · 18,9 s | Godkänd · 7,3 s |
| [Följ banans kust, forma en höjd och plantera på land](../tests/browser/islands.spec.ts#L9) | Godkänd · 1,4 min | Godkänd · 16,2 s |
| [Måla blandad växtlighet, prova i 3D och ångra eller sudda](../tests/browser/landscape.spec.ts#L12) | Godkänd · 1,5 min | Godkänd · 18,5 s |
| [Namnge, lås och öppna ett lager igen i telefonformat](../tests/browser/layers.spec.ts#L8) | Godkänd · 54,1 s | Godkänd · 11,2 s |
| [Följ byggguiden i två riktningar på telefon, exportera och spela](../tests/browser/lesson.spec.ts#L7) | Godkänd · 59,1 s | Godkänd · 12,5 s |
| [Gå till alla verktyg mitt i ett byggsteg och behåll historiken](../tests/browser/lesson.spec.ts#L100) | Godkänd · 17,6 s | Godkänd · 4,7 s |
| [Åtta spelare med alla sex datornivåer i arbetstråden](../tests/browser/levels.spec.ts#L6) | Godkänd · 1,2 min | Godkänd · 33,5 s |
| [Långa titlar, miniatyrer och knappar i ett fullt bibliotek](../tests/browser/library.spec.ts#L51) | Godkänd · 24,4 s | Godkänd · 4,8 s |
| [Rikta ljus mot koppen, ändra färg, räckvidd och mål](../tests/browser/lighting.spec.ts#L8) | Godkänd · 47,7 s | Godkänd · 11,3 s |
| [Öppna en länk i en annan profil, förhandsvisa, kopiera och spela](../tests/browser/link.spec.ts#L27) | Godkänd · 1,5 min | Godkänd · 16,5 s |
| [Återgå från en trasig länk och starta en delad spellista](../tests/browser/link.spec.ts#L147) | Godkänd · 40,4 s | Godkänd · 10,5 s |
| [Två människor och Master på samma hål över två omladdningar](../tests/browser/match.spec.ts#L4) | Godkänd · 2,4 min | Godkänd · 32,5 s |
| [Datorn provspelar och verifierar en U-bana](../tests/browser/match.spec.ts#L51) | Godkänd · 20,8 s | Godkänd · 7,4 s |
| [Måla på två våningar och sudda på en vald nivå på telefon](../tests/browser/materials.spec.ts#L7) | Godkänd · 58,4 s | Godkänd · 12,9 s |
| [Pekytor, avbrutet drag, rotation och meny med sparad omgång](../tests/browser/matrix.spec.ts#L72) | Godkänd · 4,9 min | Godkänd · 57,2 s |
| [Piltangenter, avbruten laddning, ett giltigt släpp, tabbning och paus](../tests/browser/matrix.spec.ts#L136) | Godkänd · 18,7 s | Godkänd · 5,6 s |
| [Två samtidiga pekpunkter och avbrott på kraftreglaget](../tests/browser/matrix.spec.ts#L214) | Godkänd · 20,5 s | Endast Chromium |
| [Svenskt pekflöde med pixeltäthet 3, rotation, putt och utkast](../tests/browser/mobile.spec.ts#L45) | Godkänd · 48,3 s | Godkänd · 22,9 s |
| [Sikta, växla kamera och slå i liggande surfplatteformat](../tests/browser/mobile.spec.ts#L133) | Godkänd · 51,2 s | Godkänd · 17,2 s |
| [Sök, placera dekor och en spelbar port, verifiera och spela en kopia](../tests/browser/objects.spec.ts#L8) | Godkänd · 1,4 min | Godkänd · 25,7 s |
| [Delbilder och kategorival vid rotation](../tests/browser/objects.spec.ts#L95) | Godkänd · 21,4 s | Godkänd · 5,5 s |
| [Byt miljö och väder och rotera skärmen](../tests/browser/objects.spec.ts#L125) | Godkänd · 46,8 s | Godkänd · 16,5 s |
| [Måla en hel dunge i ett drag, ångra, dölj och visa i 3D](../tests/browser/objects.spec.ts#L203) | Godkänd · 1,0 min | Godkänd · 8,6 s |
| [Förhandsvisa roterade delar och avbryt placering](../tests/browser/placement.spec.ts#L6) | Godkänd · 1,6 min | Godkänd · 18,8 s |
| [Särspel efter omladdning, två scorekort och revansch för alla](../tests/browser/playoff.spec.ts#L4) | Godkänd · 1,6 min | Godkänd · 38,6 s |
| [Rita utslaget på Madeira innan spelaren får slå från banbiblioteket](../tests/browser/presentation.spec.ts#L4) | Godkänd · 34,3 s | Godkänd · 4,8 s |
| [Alla bollmönster med pekare och tangentbord i en WebGL-kontext](../tests/browser/preview.spec.ts#L6) | Godkänd · 1,5 min | Godkänd · 28,2 s |
| [Dra i bollen, avbryt och slå en gång från rätt position](../tests/browser/pull.spec.ts#L30) | Godkänd · 34,5 s | Godkänd · 15,4 s |
| [Två fingrar, avbrott, återgång till noll och släpp på själva bollen](../tests/browser/pull.spec.ts#L128) | Godkänd · 18,8 s | Endast Chromium |
| [Övningsputt på välkomstsidan utan att spara en match](../tests/browser/pull.spec.ts#L166) | Godkänd · 3,0 s | Godkänd · 832 ms |
| [Styr under draget, mät färgerna framför bollen och jämför visad vinkel och kraft med slaget](../tests/browser/pull.spec.ts#L225) | Godkänd · 1,6 min | Godkänd · 23,2 s |
| [Snabbspel med avbrott, vatten, återställning, hopp och putt](../tests/browser/putt.spec.ts#L4) | Godkänd · 51,5 s | Godkänd · 22,4 s |
| [Skapa, inspektera och spela ett hål på två nivåer i Snabbbygge](../tests/browser/quick-build.spec.ts#L7) | Godkänd · 1,6 min | Godkänd · 22,1 s |
| [Prova ett hopp i Snabbbygge och spara en kopia](../tests/browser/quick-build.spec.ts#L63) | Godkänd · 34,6 s | Godkänd · 7,4 s |
| [Export från minnet utan tillgänglig lagring](../tests/browser/recovery.spec.ts#L6) | Godkänd · 21,4 s | Godkänd · 17,4 s |
| [Tydligt fel och nytt försök utan WebGL 2](../tests/browser/recovery.spec.ts#L36) | Godkänd · 7,4 s | Godkänd · 6,2 s |
| [Paus i bakgrunden och återställd grafikkontext](../tests/browser/recovery.spec.ts#L53) | Godkänd · 41,0 s | Godkänd · 10,2 s |
| [Återställning från IndexedDB efter ett avbrott under skrivning](../tests/browser/recovery.spec.ts#L102) | Godkänd · 33,8 s | Godkänd · 9,9 s |
| [Kopia av Krabi med flyttad kopp, kvarnport, vind, verifiering och utmaning](../tests/browser/remix.spec.ts#L7) | Godkänd · 1,3 min | Godkänd · 22,1 s |
| [Kopprepris, favorit och utmaning utan ändrad poäng](../tests/browser/replay.spec.ts#L4) | Godkänd · 1,9 min | Godkänd · 33,0 s |
| [Forma länkade längder, vinklar och höjder, avbryt och ångra](../tests/browser/reshape.spec.ts#L27) | Godkänd · 1,2 min | Godkänd · 16,1 s |
| [Öppna en importerad väg igen och flytta med porten](../tests/browser/rework.spec.ts#L11) | Godkänd · 50,8 s | Godkänd · 15,4 s |
| [Oavgjort mellan åtta spelare efter 27 hål i telefonformat](../tests/browser/scorecard.spec.ts#L35) | Godkänd · 30,8 s | Godkänd · 10,2 s |
| [Forma en green, höj en kulle, öppna sargen, spela och spara](../tests/browser/sculpt.spec.ts#L12) | Godkänd · 1,2 min | Godkänd · 15,2 s |
| [Rita en kontur på telefon, rotera mitt i ett drag och ångra](../tests/browser/sculpt.spec.ts#L93) | Godkänd · 12,9 s | Godkänd · 5,5 s |
| [Grafik, ljudprov, tyst läge, hjälp, eftertexter och sparade val](../tests/browser/settings.spec.ts#L6) | Godkänd · 52,7 s | Godkänd · 18,4 s |
| [Ljus och vind med jämförelse, avbruten gest och en samlad ändring](../tests/browser/sky.spec.ts#L6) | Godkänd · 2,7 min | Godkänd · 33,9 s |
| [Första bild, filsökvägar, omladdning, ljud, AI och editor](../tests/browser/smoke.spec.ts#L4) | Godkänd · 34,2 s | Godkänd · 15,9 s |
| [Slagkarta med 81 slag, målområde och export av tabellen](../tests/browser/spread.spec.ts#L5) | Godkänd · 24,7 s | Godkänd · 8,7 s |
| [Skapa, ändra, ångra, verifiera, exportera och importera en kopia](../tests/browser/studio.spec.ts#L5) | Godkänd · 53,6 s | Godkänd · 19,1 s |
| [Redigera originaldelar med smal telefon i båda lägena](../tests/browser/studio.spec.ts#L82) | Godkänd · 22,5 s | Godkänd · 5,9 s |
| [Separat slaganalys av vattenmiss och tvåslagshopp](../tests/browser/study.spec.ts#L25) | Godkänd · 55,2 s | Godkänd · 16,5 s |
| [Slaganalys på telefon med snabba ändringar och kamerabyte](../tests/browser/study.spec.ts#L93) | Godkänd · 16,7 s | Godkänd · 4,7 s |
| [Mät hoppet i Krabi, fotografera och justera utgångsvinkeln](../tests/browser/survey.spec.ts#L11) | Godkänd · 1,2 min | Godkänd · 15,6 s |
| [Mätning och bollvy på telefon och liten surfplatta](../tests/browser/survey.spec.ts#L80) | Godkänd · 39,4 s | Godkänd · 8,5 s |
| [Samordna flera hinder och överför en tid till slaganalysen](../tests/browser/timing.spec.ts#L33) | Godkänd · 1,1 min | Godkänd · 16,8 s |
| [Dra i tidslinjen och fäll ihop mobilreglagen medan hindret rör sig](../tests/browser/timing.spec.ts#L87) | Godkänd · 17,9 s | Godkänd · 6,0 s |
| [Rita en stötfångares väg, flytta en punkt och lägg till ett stopp](../tests/browser/timing.spec.ts#L118) | Godkänd · 50,5 s | Godkänd · 11,9 s |
| [Rita, vänd och spara en simväg med pekskärm](../tests/browser/timing.spec.ts#L205) | Godkänd · 22,7 s | Godkänd · 8,5 s |
| [Sök med tangentbordet och återanvänd en favorit efter omladdning](../tests/browser/tool-guide.spec.ts#L5) | Godkänd · 31,0 s | Godkänd · 6,7 s |
| [Alla nio hål med två människor, en dator och två omladdningar](../tests/browser/tour.spec.ts#L40) | Godkänd · 7,0 min | Godkänd · 3,8 min |
| [Bygg en U-bana från tomt, exportera och importera och låt Master avsluta](../tests/browser/uturn.spec.ts#L6) | Godkänd · 40,8 s | Godkänd · 14,2 s |
| [Återuppta en match på dess egen banversion efter ändringar](../tests/browser/versions.spec.ts#L5) | Godkänd · 1,1 min | Godkänd · 21,7 s |
| [Välkomstsidan på två språk med provputt, galleri och filer](../tests/browser/welcome.spec.ts#L9) | Godkänd · 30,9 s | Godkänd · 12,9 s |
| [Synliga knappar och mobilmeny i telefon-, surfplatte- och datorformat](../tests/browser/welcome.spec.ts#L79) | Godkänd · 7,9 s | Godkänd · 4,4 s |
| [Genvägar till matcher och repriser](../tests/browser/welcome.spec.ts#L179) | Godkänd · 26,2 s | Godkänd · 6,9 s |
| [Öppna en kopia från välkomstsidan på telefon och hämta bara den valda banan](../tests/browser/welcome.spec.ts#L190) | Godkänd · 14,9 s | Godkänd · 6,8 s |
| [Starta match från ett omslag och skapa en redigerbar kopia från en bild](../tests/browser/welcome.spec.ts#L230) | Godkänd · 33,0 s | Godkänd · 9,9 s |
| [Jämför pyramid och spelbar port och placera en palm](../tests/browser/welcome.spec.ts#L257) | Godkänd · 15,2 s | Godkänd · 5,6 s |
| [Hämta, spela och öppna ett bonushål som en egen kopia](../tests/browser/welcome.spec.ts#L338) | Godkänd · 1,0 min | Godkänd · 22,8 s |

På båda motorerna tillkom [36 ljudprov](../tools/audio.ts) med 48 000 sampel per sekund. [Resursmätning](../tools/resources.ts) och [skärmkanter](../tools/insets.ts) redovisas i [det samlade protokollet](QA-1.2.md).
