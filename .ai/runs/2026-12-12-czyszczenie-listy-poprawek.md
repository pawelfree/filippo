# Czyszczenie listy poprawionych ćwiczeń

- Data: 2026-12-12
- Status: zakończony
- Cel: umożliwić usunięcie informacji o już przejrzanych poprawkach bez usuwania ćwiczeń i ich akceptacji.
- Powiązanie: [Trwałe weryfikacje](../specs/implemented/2026-12-12-trwale-weryfikacje.md).
- Dodano przycisk „Wyczyść listę” oraz endpoint usuwający wyłącznie migawki poprzednich wersji widocznych, zaakceptowanych ćwiczeń; porównywane są identyfikator, hash treści i migawka. Ćwiczenia i ich statusy pozostają bez zmian.
- Kompilacja, siedem testów logiki/interfejsu oraz test integracyjny na izolowanej gałęzi Neon przeszły. Test obejmuje również zachowanie później dodanych lub zmienionych wpisów.
- Zbudowano i uruchomiono lokalny obraz po sprawdzeniu braku aktywnych zleceń i połączeń HTTPS. Potwierdzono serwowanie przycisku i walidację pustego żądania. Nie czyszczono rzeczywistej listy.
- Podgląd w przeglądarce był niedostępny; działanie interfejsu sprawdzono w testach DOM.
