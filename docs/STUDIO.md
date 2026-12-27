# Bygg ditt första hål

[Öppna Course Studio](https://caripson.github.io/NEXTGEN-PUTT/play/?studio) eller välj **Bygg bana** i huvudmenyn. Du kan börja med en mall, bygga från tomt eller göra en egen kopia av ett hål i världstouren.

Under **Bygg ditt första hål** på [välkomstsidan](https://caripson.github.io/NEXTGEN-PUTT/#studio) finns **Utforska 72 delar**. Välj först ett av de tre exemplen. Öppna biblioteket, sök på exempelvis *pyramid* och jämför Pyramid med Pyramidport. Välj delen i exemplet och tryck i ritvyn för att placera den. Under **Egenskaper** kan du trycka på delens namn för att visa byggtipset igen.

## Första putten

1. Välj **Mallar → Första putten**. Startplattan och koppen finns redan på plats. Ge hålet ett eget namn.
2. Öppna **Miljö** och välj vind **1 m/s**. Tryck på **Provspela**. På telefon kan du fälla ihop panelen för att se hela hålet.
3. Sikta rakt fram och prova **46,7 %** kraft på den här mallen. Dra kraftkontrollen nedåt och släpp. Vill du ställa in slaget i förväg väljer du **Inställningar → Styrning → Kraft + knapp**. Knapparna **−** och **+** ändrar kraften med 0,1 procentenhet i taget.
4. Välj **Tillbaka till editorn**. Med **Senaste slaget** kan du visa och dölja spåret. På en liten skärm finns knappen bredvid **Ångra** och **Gör om**. Flytta koppen en liten bit, provspela igen och se hur mycket du behöver ändra riktningen.

![Första putten i den svenska editorn](screens/studio-start.jpg)

När ett provspel går i kopp sparar spelet slag, tidpunkter och slumpfrö lokalt. Editorn spelar igenom kommandona med samma fysik innan du får märket **Verifierad**. Ändrar du banans form eller vind behöver du provspela igen. Ett utkast kan alltid sparas och exporteras.

## Bygg en miljö runt hålet

Öppna en redigerbar kopia av [Soltemplet](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=temple), [Kristallagunen](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=lagoon) eller [Havsborgen](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=keep). Vill du börja från ett vanligt hål går samma delar att söka upp i **Delar**.

[![Kristallagunen med grotta, studspelare och lyktor](../src/welcome/pictures/lagoon.webp)](https://caripson.github.io/NEXTGEN-PUTT/play/?studio=lagoon)

1. Välj **Miljö → Välj miljö**. Välj en av de nio tourplatserna eller **Gizaoasen**, **Den gömda grottsjön** eller **Höglandskusten**. Banan står kvar när du byter plats. I **3D** kan du se hur ljuset förändras.
2. Välj **Atmosfär** för dimma, regn, snöfall, kronblad eller eldflugor. Vind och underlag påverkar bollens rörelse. Regnet ger våta reflexer. Aktivera minskad rörelse för att slippa rörliga partiklar.
3. Sök på **Palm** i **Delar**. Tryck bredvid banan för att placera ett träd. Välj **Palm → Pensel** för att dra ut en hel rad. Släpp när du är nöjd. Du kan fortsätta plantera med nya drag eller enstaka tryck. Avsluta med krysset eller Esc. Ångra tar bort det senaste draget. Varje träd kan flyttas för sig.
4. Välj en **Pyramid**. I **Egenskaper** kan du ändra läge, höjd, riktning, färg och fundament. Välj **Sandö**, **Stensockel**, **Träbrygga**, **Inget** eller låt spelet välja. När något skymmer banan, stäng av **Visa dekor i ritläge** i **Miljö** eller tryck D. Växla till **3D** för att se allt igen. Valet påverkar inte provspel eller export.
5. Sök på **Grotta** och lägg den tvärs över en raksträcka. Justera **Fri bredd** och **Höjd i mitten**. Taket lyfts av i ritläge. Slå genom öppningen, prova sedan att träffa väggen. **Pyramidport** och **Borgport** är två andra spelbara passager.

| Kategori | Exempel |
| --- | --- |
| Bana | Startplatta, kopp, raksträcka, kurva, dosering, bro, tunnel, hoppramp, landning |
| Hinder | Sarg, port, grotta, rotor, glidblock, kryssrotor, studspelare, kil, sand, vatten |
| Växter | Palm, tall, bambu, körsbärsträd, häck, kaktus |
| Landskap | Klippor, öar, basalt, sanddyner, vattenfall, kristaller |
| Byggnader | Pyramider, ruiner, pagoder, borgar, kvarnar, skyskrapor |
| Strand & hav | Parasoll, solstolar, bryggor, båtar, lotusblommor |
| Detaljer | Lyktor, bänkar, rep, skyltar, lådor, gonggong |

Dekor har inga kollisioner. Välj en fysisk del under **Hinder** när du vill påverka slaget. Du kan kombinera en dekoration med en sarg eller studspelare. Kontrollera alltid i 3D att bollen har en läsbar väg till koppen. Gränsen är 240 delar per hål.

När ett provspel är verifierat finns frö och kommandon under **Kontroll → Exakta slag för holecheck**. [Modulguiden](EXTENDING.md) visar hur du upprepar provet med källkoden utan att starta 3D-vyn.

## Bygg om Krabi

Under **Bygg bana → Världstour**, leta upp **Last Light** och tryck på **Bygg om**. Originalet ligger kvar. Den här varianten har en kvarnport på vägen mot hoppet och en kopp strax till höger om mitten.

| Del | X i meter | Z i meter | Nivå i meter | Inställning |
| --- | ---: | ---: | ---: | --- |
| Kopp | 0,35 | −13,4 | 0 | På den bortre greenen |
| Port | 0 | −3,4 | 0 | Hastighet 55°/s |

- Välj **Kopp** i delbiblioteket och tryck på greenen. Ställ in läget under **Egenskaper**. Positivt X går åt höger och negativt Z går framåt i grundvyn. Du kan skriva decimaltal med komma eller punkt.
- Placera **Port** före hopprampen. Ange läget i tabellen och höj **Hastighet** till 55. Vingarna börjar snurra. En port med hastighet noll har fri passage mellan stolparna.
- Under **Miljö** väljer du vind **3,5 m/s**. Växla till **3D** och granska öppningen och var bollen kan landa.

![En redigerbar kopia av Krabi med en port före hopprampen](screens/studio-gate.jpg)

Tryck **Provspela** för att testa själv. Knappen med processorsymbolen bredvid startar ett **AI-test**. Under **Kontroll** kan du välja en varning för att hitta problemet i vyn. Efter ett lyckat provspel kan du välja **Utmana en vän**, fylla i två namn och starta en lokal match. Lämna över enheten mellan slagen. Nästa spelare trycker på **Jag är redo**.

## Prova en U-sväng

Öppna exemplet **Returen** nedan och tryck på **Visa hela banan**. Här går en bra första putt ofta bort från koppen. Greenen ligger nära startplattan, men spelvägen följer den bortre kurvan.

![Returen med båda raksträckorna och kurvan](screens/studio-return.jpg)

Markera kurvan. En **båge på 180°** och **längd 8,796 m** ger en halvcirkel med 2,8 m radie längs mittlinjen. Pröva **Spegla** och sedan **Ångra**. När du förlänger en egen bana, slå på **Fäst**, välj en del och tryck på en turkos anslutningspunkt. Den nya delen får rätt riktning och höjd. Vill du bygga ett hopp kan du lägga in en **Hoppramp**, ta bort sargen vid rampens slut och sätta ut en **Landning** på andra sidan.

## Exempelfiler

Öppna en fil och välj **Download raw file** på GitHub. Behåll filändelsen `.ngputt.json`. Välj sedan **Bygg bana → Importera** i spelet.

| Fil | Öva på |
| --- | --- |
| [Kvällsputten](examples/putten.ngputt.json) | Fart, vind och kopplacering |
| [Lyktorna i Krabi](examples/lyktorna.ngputt.json) | Roterande port, hopp och landning |
| [Returen](examples/returen.ngputt.json) | Kurvradie, spegling och vallningar |
| [Soltemplet](../public/examples/temple.ngputt.json) | Pyramidport mellan ruiner och palmer |
| [Kristallagunen](../public/examples/lagoon.ngputt.json) | Grottvalv, vattenfall och studspelare |
| [Havsborgen](../public/examples/keep.ngputt.json) | Borgport och tajmning för ett glidblock |
| [Hela världstouren](../public/examples/world-tour.ngputt.json) | En ordnad runda med nio hål |

Varje import skapar en ny lokal kopia. Kontrollera den med ett nytt provspel. Filen innehåller själva hålet och dess villkor. Sparade matcher, namnen på spelarna och verifieringar stannar i webbläsaren.

**Spara och dela.** Utkast sparas automatiskt på enheten. Öppna **Versioner** för att återställa en äldre utformning. Pågående matcher behåller sitt exemplar. Använd **Exportera** för en säkerhetskopia eller för att ge en vän filen. Om spelet visar **I minnet**, exportera innan du lämnar sidan.

[Banguide för alla nio hål](TOUR.md) · [Filformat](COURSE_FORMAT.md) · [Bidra med en bana](../CONTRIBUTING.md)
