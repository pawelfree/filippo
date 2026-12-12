# Trwałe weryfikacje ćwiczeń

- Data: 2026-12-12
- Status: zakończony
- Cel: zatrzymywanie i wznawianie weryfikacji, trwałe rozstrzyganie i poprawa uwag, usunięcie konkretnego ćwiczenia z zachowaniem historii.
- Specyfikacja: [Trwałe weryfikacje](../specs/implemented/2026-12-12-trwale-weryfikacje.md).
- Zapis wyników i prób w bazie powiązano z hashem treści i znaczenia. Dodano zatrzymywanie po partii, tabelę decyzji i maksymalnie trzy poprawy z ponowną oceną AI.
- Usunięcie zachowuje migawkę treści i identyfikator ćwiczenia przy historycznych odpowiedziach oraz usuwa tylko wybrane ćwiczenie. Aktywne przydziały blokują zmianę.
- Wykonano migrację bazy używanej lokalnie oraz wdrożono lokalnie po stwierdzeniu braku aktywnych zleceń. Punkty odczytu i strona odpowiadają; nie uruchamiano płatnych zapytań AI dla rzeczywistych danych.
- Przeszły kompilacja, testy DOM i logiki, test integracyjny na izolowanej gałęzi Neon, testy GOV.UK oraz 26 testów nauki i administracji. Testy bazowe uruchomiono w kontenerze, ponieważ sandbox blokował DNS Neon na hoście.
- Narzędzie przeglądarki było niedostępne, więc wyglądu nie zweryfikowano wizualnie. Ręczna akceptacja strukturalnie niepoprawnego ćwiczenia jest zablokowana, bo nie może ono być bezpiecznie użyte.
