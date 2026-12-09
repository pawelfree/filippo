# Jedna odpowiedź i profil gramatyczny

Date: 2026-12-09  
Status: completed

- Cel: wdrożyć [specyfikację](../specs/implemented/2026-12-09-single-answer-grammar-profile.md).
- Działania: ograniczono klucze w schemacie, generatorze i interfejsie; wdrożono atomowy zapis obserwacji i odczyt profilu przez widok oraz generator. Migrację zastosowano w lokalnej bazie; wszystkie 60 istniejących ćwiczeń ma po jednym kluczu.
- Kontrole: `npm run build`, `npm test` 47/47, walidacja profilu względem schematu oraz weryfikacja odczytu 348 kompetencji z lokalnej bazy. Przetestowano cztery wagi, odrzucanie wielu kluczy, generator, ponowienia, utrwalenia i wycofanie transakcji po błędzie zapisu.
- Decyzje: istniejące próby nie zawierają licznika pomyłek i nie są odtwarzane jako nowe obserwacje. Starszy klient, który nie przesyła licznika, nie tworzy obserwacji o nieznanym przebiegu.
- Nierozstrzygnięte: rzeczywiste nowe wywołanie OpenAI nie było wykonywane; sprawdzono generator odpowiedziami kontrolowanymi.
- Wynik: wdrożono na bieżącej gałęzi, bez commita.
