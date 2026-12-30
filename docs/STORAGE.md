# Kakor och lokal lagring

Öppna **Kakor** på välkomstsidan, i huvudmenyn eller under Inställningar. **Bara nödvändiga** och **Tillåt alla** är likvärdiga val. Under **Välj vad som sparas** kan du slå på två val oberoende av varandra. Väljer du **Bestäm senare** är båda avstängda.

Spelet använder webbläsarens localStorage och IndexedDB. Med ditt godkännande använder spelet också en kaka för introduktionsfilmen. Spelet gör inga analysanrop och skickar inga slag eller spelnamn till en server. Filerna för spelet hämtas från webbplatsen där det körs. Den som driver webbplatsen hanterar vanliga HTTP-anrop. Länkar till GitHub och PayPal öppnar en annan webbplats när du följer dem. Betalning sker helt hos PayPal.

Spelet läser tillgänglig information om grafikdrivrutinen lokalt för att välja hur vädret ska beräknas. Uppgiften sparas aldrig och skickas aldrig vidare. Om du väljer **Exportera bildtider** får du en fil på din egen enhet.

## Vad som kan sparas

| Funktion | Innehåll | Lagring |
| --- | --- | --- |
| Dina val | Beslutet om lagring och ett språk som du själv har valt | `ngputt.privacy.v1` och `ngputt.language.v1` |
| Fortsätt rundan | Oavslutade matcher med namn, bollar, banversion, vindfrö och påbörjat slag | `ngputt.match.v1.quick`, `ngputt.match.v1.group` och motsvarande poster i `matches` |
| Ditt skapande | Banor med miniatyrer och upp till 18 tidigare versioner, spellistor, sparade byggsatser och fästa verktyg | `holes`, `playlists`, `sets` och `ngputt.tools.v1` |
| Favoriter | Slag du själv markerar med stjärna, högst 6 MiB | `replays` |
| **Mina inställningar**, valfritt | Bland annat grafik, ljud, styrning, hjälp och nyligen använda verktyg | `ngputt.preferences.v1` och fältet `recent` i `ngputt.tools.v1` |
| **Mina inställningar**, valfritt | Introt har spelats upp eller hoppats över | Kakan `ngputt.intro.v1=1` i ett år |
| **Spelhistorik**, valfritt | Senaste hålet och automatiska repriser | `last` i `matches` och ej stjärnmärkta poster i `replays` |

Kakan innehåller samma värde för alla. Den gäller bara spelets sökväg, använder `SameSite=Lax` och markeras `Secure` vid HTTPS. Om du väljer **Bara nödvändiga** sparas inget filmval mellan sidladdningar. Du kan alltid se filmen under **Inställningar → Eftertexter → Visa introt**. Direktlänkar och minskad rörelse hoppar automatiskt över filmen.

Övriga nycklar med prefixet `ngputt.` finns i localStorage. Övriga poster finns i IndexedDB-databasen `nextgen-putt`. Reprisarkivet har en gemensam gräns på 12 MiB och gallrar vid 160 klipp. Automatiska repriser lämnar plats åt favoriter och rundans höjdpunkter. När en match är avslutad ersätts matchkopian med en avslutsmarkering så att ett avbrutet skrivförsök inte återupplivar rundan.

## Ändra ett beslut

Öppna **Kakor** igen. Avmarkera ett val och spara. Spelet rensar den kategorin på enheten och meddelar andra öppna spelflikar. Ljudet, sista hålet och repriser i den aktiva flikens minne kan fortfarande användas under spelsessionen. Dina egna banor, favoriter och pågående matcher finns kvar. Innehåll från äldre versioner kan finnas kvar i webbläsaren tills du väljer vad som ska sparas.

Övriga uppgifter finns kvar tills du ändrar eller tar bort dem, lagringsutrymmet gallras eller webbläsaren rensar webbplatsens data. Alla projekt på samma webbursprung kan dela lagringsutrymme. Spelets rensning är avgränsad till NEXTGEN PUTT. Om du själv rensar hela webbplatsens data i webbläsaren kan det även påverka andra projekt.

Exportera viktiga banor och rundor till `.ngputt.json` innan du byter enhet, webbläsare eller webbplats. Om lagring blockeras kan du fortsätta i minnet. Exportera arbetet innan du stänger eller laddar om fliken.

[Val och rensning](../src/storage/consent.ts) · [Lagring och reservläge](../src/storage/database.ts) · [Test av första besök, avslag, återkallelse och blockerad lagring](../tests/browser/privacy.spec.ts)
