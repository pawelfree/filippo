# Tryb sesji ćwiczeń

- Data: 2026-12-21
- Status: zakończony
- Cel: kontynuować wybrany tryb bez zbędnych przejść, uprościć ekran i dostosować kopiowanie.
- Specyfikacja: [tryb sesji ćwiczeń](../specs/implemented/2026-12-21-tryb-sesji-cwiczen.md).
- Działania: usunięto pytania o zmianę trybu, liczniki obu rodzajów na ekranie ćwiczenia i techniczny opis; wznowienie odczytuje rodzaj przydziału. Po wyczerpaniu trybu sesja kończy się. Kopiowanie pojawia się po ujawnieniu rozwiązania.
- Weryfikacja: `npm run build` — poprawnie; 44 testy `cloze-screen` — poprawnie; dwa testy zasobów i tokenów GOV.UK — poprawnie. W pierwszej próbie test serwera był blokowany przez sandbox; ponowienie z dostępem do lokalnego portu zakończyło się poprawnie.
- Ograniczenia: wizualne sprawdzenie w rzeczywistej przeglądarce niedostępne — host przeglądarki nie odpowiadał. Testy DOM obejmują widoczność i przebiegi.
- Wynik: zaimplementowano; nie wdrażano działającej aplikacji.
