# Kakor och lokal lagring

Öppna **Kakor** på välkomstsidan, i huvudmenyn eller under Inställningar. **Bara nödvändiga** och **Tillåt alla** är likvärdiga val. Under **Välj vad som sparas** kan du slå på två val oberoende av varandra. Väljer du **Bestäm senare** är båda avstängda.

Spelet använder webbläsarens localStorage och IndexedDB. Med ditt godkännande använder spelet också en kaka för introduktionsfilmen. Spelet gör inga analysanrop. Vid lokalt spel stannar slag och spelnamn i webbläsaren. Filerna för spelet hämtas från webbplatsen där det körs. Den som driver webbplatsen hanterar vanliga HTTP-anrop. Länkar till GitHub och PayPal öppnar en annan webbplats när du följer dem. Betalning sker helt hos PayPal.

Spelet läser tillgänglig information om grafikdrivrutinen lokalt för att välja hur vädret ska beräknas. Uppgiften sparas aldrig och skickas aldrig vidare. Om du väljer **Exportera bildtider** får du en fil på din egen enhet.

## Spela online

När du öppnar [online](ONLINE.md) ansluter spelet till en Cloudflare Worker. Den räknar anslutna spelare och spelare i kön. När du går med i kön eller ett rum skickas ditt smeknamn, din avatar och din bollfärg. I en match delar du också slag, bollägen och resultat med de andra spelarna. Använd ett smeknamn och dela bara rumskoden, länken eller QR-koden med dem du vill bjuda in. QR-koden skapas på din enhet.

Servern håller kön och rummen medan ni spelar. Matchlängd, scorekort och eventuella reaktioner och svar på en returmatch delas inom rummet. Reaktioner och svar rensas när nästa hål eller match börjar. Inaktiva rum rensas efter 15 minuter och slutresultat efter tre minuter vid nästa städning. En plats reserveras i 45 sekunder efter ett avbrott. Webbläsarens nyckel för återanslutning finns bara i flikens minne. Träning och onlinematcher fyller inga lokala sparplatser.

Träningsslag stannar på din enhet och hamnar aldrig i reprisarkivet. Slag i en onlinematch kan ses igen i fliken. Spelarna kan spara egna och andras slag med smeknamn, avatar och bollfärgen som visades på deras skärm via **Spelhistorik** eller genom att markera en favorit. Varken inbjudan eller nyckeln för återanslutning ingår i reprisen.

## Vad som kan sparas

| Funktion | Innehåll | Lagring |
| --- | --- | --- |
| Dina val | Beslutet om lagring och ett språk som du själv har valt | `ngputt.privacy.v1` och `ngputt.language.v1` |
| Fortsätt rundan | Oavslutade matcher med namn, bollar, banversion, vindfrö och påbörjat slag | `ngputt.match.v1.quick`, `ngputt.match.v1.group` och motsvarande poster i `matches` |
| Ditt skapande | Banor med miniatyrer och upp till 18 tidigare versioner, spellistor, sparade byggsatser och fästa verktyg | `holes`, `playlists`, `sets` och `ngputt.tools.v1` |
| Favoriter | Slag du själv markerar med stjärna, högst 6 MiB | `replays` |
| **Mina inställningar**, valfritt | Grafik, ljud, styrning, hjälp, avatar och bollfärg online samt nyligen använda verktyg. Smeknamnet ingår inte. | `ngputt.preferences.v1` och fältet `recent` i `ngputt.tools.v1` |
| **Mina inställningar**, valfritt | Introt har spelats upp eller hoppats över | Kakan `ngputt.intro.v1=1` i ett år |
| **Spelhistorik**, valfritt | Senaste hålet och automatiska repriser | `last` i `matches` och ej stjärnmärkta poster i `replays` |

Kakan innehåller samma värde för alla. Den gäller bara spelets sökväg, använder `SameSite=Lax` och markeras `Secure` vid HTTPS. Oavsett om du startar eller hoppar över filmen gäller samma val för välkomstsidan och direktlänkar. Om du väljer **Bara nödvändiga** sparas inget filmval mellan sidladdningar.

När du väljer **Starta spelet** följer introt dina ljudinställningar. Via en direktlänk, till exempel en inbjudan eller Expedition, börjar filmen utan ljud medan spelet laddar den valda vyn. Om webbläsaren blockerar uppspelningen kan du trycka på **Visa introt** på titelbilden. Tryck på **M** eller ljudknappen för att slå på filmljudet. Vid minskad rörelse eller om webbläsaren begär att spara data spelas filmen inte upp automatiskt. Du kan alltid se filmen under **Inställningar → Eftertexter → Visa introt**.

Övriga nycklar med prefixet `ngputt.` finns i localStorage. Övriga poster finns i IndexedDB-databasen `nextgen-putt`. När en match är avslutad ersätts matchkopian med en avslutsmarkering så att ett avbrutet skrivförsök inte återupplivar rundan.

Reprisarkivet delar på 12 MiB. Vid 160 poster eller fullt arkiv kan flera slag på samma hål få dela en bankopia. Spelet sparar bolläge, tid, slag, vindens startvärde och en kontrollsumma för den inspelade rörelsen. När du öppnar ett sådant slag beräknar spelet rörelsen igen och kontrollerar att den stämmer innan reprisen visas. Favoriter behåller hela inspelningen. Om arkivet ändå blir fullt gallras automatiska repriser. Äldre eller ofullständiga inspelningar visas som delar av matcher.

## Ändra ett beslut

Öppna **Kakor** igen. Avmarkera ett val och spara. Spelet rensar den kategorin på enheten och meddelar andra öppna spelflikar. Ljudet, sista hålet och repriser i den aktiva flikens minne kan fortfarande användas under spelsessionen. Dina egna banor, favoriter och pågående matcher finns kvar. Innehåll från äldre versioner kan finnas kvar i webbläsaren tills du väljer vad som ska sparas.

Övriga uppgifter finns kvar tills du ändrar eller tar bort dem, lagringsutrymmet gallras eller webbläsaren rensar webbplatsens data. Alla projekt på samma webbursprung kan dela lagringsutrymme. Spelets rensning är avgränsad till NEXTGEN PUTT. Om du själv rensar hela webbplatsens data i webbläsaren kan det även påverka andra projekt.

Exportera viktiga banor och rundor till `.ngputt.json` innan du byter enhet, webbläsare eller webbplats. Om lagring blockeras kan du fortsätta i minnet. Exportera arbetet innan du stänger eller laddar om fliken.

[Val och rensning](../src/storage/consent.ts) · [Lagring och reservläge](../src/storage/database.ts) · [Test av första besök, avslag, återkallelse och blockerad lagring](../tests/browser/privacy.spec.ts)
