# Webbläsartester för NEXTGEN PUTT 1.1

[Samlat protokoll](QA-1.1.md) · [Kör testerna själv](PUBLISHING.md) · [Testat spelbygge](https://github.com/Caripson/NEXTGEN-PUTT/commit/cc3d1d453762a7f8e649d61f88f1477cccdab540) · [GitHub Actions](https://github.com/Caripson/NEXTGEN-PUTT/actions/runs/52190530613)

Båda motorerna körde produktionsbygget under `/NEXTGEN-PUTT/` på en statisk HTTP-server i Ubuntu 24.04. En testprocess per motor, inga automatiska omförsök. Varje länk går till det körda testet. Tiderna kommer från Playwright och omfattar hela testflödet. Programvarurenderingen på testmaskinerna gör dessa tider olämpliga för att uppskatta spelets bildfrekvens.

| Flöde | Chromium 141 | WebKit 26 |
| --- | ---: | ---: |
| [Export och import av en spellista i rätt ordning, åtta platser och sex datornivåer](../tests/browser/exchange.spec.ts#L8) | Godkänd · 30,4 s | Godkänd · 17,3 s |
| [Importerad bana under bro och genom låg tunnel fram till koppen](../tests/browser/exchange.spec.ts#L71) | Godkänd · 19,2 s | Godkänd · 11,7 s |
| [Importerad green vid vattenytan med verifierad putt i editorn](../tests/browser/exchange.spec.ts#L114) | Godkänd · 11,6 s | Godkänd · 7,0 s |
| [128 m långt hål, rotation och flytt av start, flagga och båda rutnätsaxlarna i telefonformat](../tests/browser/framing.spec.ts#L155) | Godkänd · 9,3 s | Godkänd · 6,5 s |
| [Åtta spelare på samma hål, med jämförelse av workerns sex nivåer och bokförda slag](../tests/browser/levels.spec.ts#L6) | Godkänd · 37,7 s | Godkänd · 30,7 s |
| [Fullt bibliotek med miniatyrer, namn, beskrivningar och fem reglage per kort i sju storlekar. Rotation och spel på sista hålet](../tests/browser/library.spec.ts#L51) | Godkänd · 7,3 s | Godkänd · 3,7 s |
| [Två människoplatser och en Master över två omladdningar](../tests/browser/match.spec.ts#L4) | Godkänd · 53,2 s | Godkänd · 27,3 s |
| [AI-provspel av användarens U-bana och lagrat bevis](../tests/browser/match.spec.ts#L51) | Godkänd · 11,3 s | Godkänd · 5,9 s |
| [Skärmrotation, träffytor, menyer och reglage i båda riktningarna](../tests/browser/matrix.spec.ts#L76) | Godkänd · 2,4 min | Godkänd · 30,7 s |
| [Piltangenter, avbruten laddning, ett giltigt släpp, tabbning och paus](../tests/browser/matrix.spec.ts#L139) | Godkänd · 12,6 s | Godkänd · 4,2 s |
| [Två samtidiga pekpunkter och avbrott med DevTools-protokollet](../tests/browser/matrix.spec.ts#L217) | Godkänd · 8,6 s | Endast Chromium |
| [Svenskt pekflöde med pixeltäthet 3, rotation, putt, utkast och lyckat provspel](../tests/browser/mobile.spec.ts#L45) | Godkänd · 27,3 s | Godkänd · 17,9 s |
| [Emulerad surfplatta i liggande läge med kamerabyte, riktning, återställning och putt](../tests/browser/mobile.spec.ts#L133) | Godkänd · 24,9 s | Godkänd · 12,5 s |
| [Söka, placera natur och spelbar öppning, verifiera, exportera och spela en kopia](../tests/browser/objects.spec.ts#L8) | Godkänd · 39,6 s | Godkänd · 17,1 s |
| [Alla miniatyrer på telefon och vald kategori efter rotation](../tests/browser/objects.spec.ts#L95) | Godkänd · 13,7 s | Godkänd · 3,3 s |
| [Alla tolv miljöer och väderval i 3D, vid rotation, ångra och ny import](../tests/browser/objects.spec.ts#L125) | Godkänd · 21,8 s | Godkänd · 9,1 s |
| [Måla en palmlund med penseln, ångra hela draget, dölj dekor, granska i 3D och exportera](../tests/browser/objects.spec.ts#L203) | Godkänd · 20,3 s | Godkänd · 5,9 s |
| [Omladdning under särspel, båda scorekorten och revansch med hela gruppen](../tests/browser/playoff.spec.ts#L4) | Godkänd · 50,1 s | Godkänd · 34,9 s |
| [Samtliga bollmönster, mus- och tangentbordsrotation i en WebGL-kontext](../tests/browser/preview.spec.ts#L6) | Godkänd · 45,2 s | Godkänd · 17,6 s |
| [Snabbspel i Krabi, avbrutna drag, vatten, återställning, hopp och sänkt putt](../tests/browser/putt.spec.ts#L4) | Godkänd · 33,6 s | Godkänd · 19,0 s |
| [Export från minnet vid blockerad lagring](../tests/browser/recovery.spec.ts#L6) | Godkänd · 13,1 s | Godkänd · 9,2 s |
| [Felmeddelande och nytt försök utan WebGL 2](../tests/browser/recovery.spec.ts#L36) | Godkänd · 4,2 s | Godkänd · 2,4 s |
| [Flikbyte under laddning, paus och återskapad WebGL-kontext](../tests/browser/recovery.spec.ts#L53) | Godkänd · 22,5 s | Godkänd · 8,0 s |
| [Återgång till en giltig kopia i IndexedDB efter ett skadat sparförsök](../tests/browser/recovery.spec.ts#L102) | Godkänd · 16,4 s | Godkänd · 8,0 s |
| [Kopia av Krabi på surfplatta, ny kopp, kvarn, vind, verifiering och lokal utmaning](../tests/browser/remix.spec.ts#L7) | Godkänd · 41,9 s | Godkänd · 18,5 s |
| [Repris, favorit och turbyte i Slå det där! med oförändrat matchresultat](../tests/browser/replay.spec.ts#L4) | Godkänd · 52,7 s | Godkänd · 26,8 s |
| [Åtta delade vinnare efter 27 hål, långa namn och tillgängliga knappar i sex format](../tests/browser/scorecard.spec.ts#L35) | Godkänd · 12,0 s | Godkänd · 9,5 s |
| [Grafik, ljudsignal, volym, hjälp, eftertexter och lokala inställningar](../tests/browser/settings.spec.ts#L6) | Godkänd · 25,9 s | Godkänd · 10,9 s |
| [Första laddning, omladdning, sökvägar, ljud, AI-worker och Course Studio](../tests/browser/smoke.spec.ts#L4) | Godkänd · 17,9 s | Godkänd · 13,5 s |
| [Skapa, redigera, ångra, verifiera, återvända, exportera och importera](../tests/browser/studio.spec.ts#L5) | Godkänd · 30,0 s | Godkänd · 15,7 s |
| [Alla originaldelar i en kopia, stående och liggande telefon](../tests/browser/studio.spec.ts#L82) | Godkänd · 10,1 s | Godkänd · 4,0 s |
| [Hela världstouren i realtid med två människoplatser, en dator och två omladdningar](../tests/browser/tour.spec.ts#L40) | Godkänd · 5,5 min | Godkänd · 3,0 min |
| [Tom editor till färdig U-bana, export, import och lyckat spel med Master](../tests/browser/uturn.spec.ts#L6) | Godkänd · 19,8 s | Godkänd · 10,9 s |
| [En pågående match behåller sin version när nyare versioner sparas och återställs](../tests/browser/versions.spec.ts#L5) | Godkänd · 31,1 s | Godkänd · 16,5 s |
| [Båda språken, provputt, nio bilder, banfil, källkodslänk och huvudmeny](../tests/browser/welcome.spec.ts#L7) | Godkänd · 17,0 s | Godkänd · 11,9 s |
| [Bildval, knappar och mobilmeny i sju storlekar med rotation](../tests/browser/welcome.spec.ts#L74) | Godkänd · 4,9 s | Godkänd · 2,7 s |
| [Genvägar från guiden till turnering, lokal match och repriser](../tests/browser/welcome.spec.ts#L132) | Godkänd · 14,1 s | Godkänd · 4,3 s |
| [Match på valt hål och ett enda sparat exemplar av en mall vid omladdning](../tests/browser/welcome.spec.ts#L143) | Godkänd · 12,9 s | Godkänd · 6,5 s |
| [Biblioteket med 72 delar, sökning efter pyramider, öppna verktyg och placera palm](../tests/browser/welcome.spec.ts#L170) | Godkänd · 7,3 s | Godkänd · 4,1 s |
| [Bonusbanan i välkomstsidans galleri, oförändrad nedladdning, match, redigering och omladdning](../tests/browser/welcome.spec.ts#L251) | Godkänd · 33,1 s | Godkänd · 10,4 s |

Pekprovet med samtidiga fingrar skickar händelser genom Chromiums DevTools-protokoll. Båda motorerna provar dessutom tryck, drag, en andra pekarhändelse och avbrutna gester. Telefon och surfplatta avser emulerade storlekar, pixeltäthet och inmatningssätt.

I tourtestet läser testföraren sparfilen och väljer ett slag för varje människoplats med hjälp av spelets planerare. Den drar för att sikta, ställer in kraften och trycker på slagknappen. Datorplatsen använder spelets ordinarie worker. De sparade slagserierna för parproven används i den separata fysiksviten.
