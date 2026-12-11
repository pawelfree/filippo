# Przyspieszenie odczytu kolejki nauki

- Data: 2026-12-12
- Status: zakończono częściową poprawę
- Cel: zmniejszyć liczbę operacji przy wyborze następnego ćwiczenia bez zmiany kolejności nauki.
- Specyfikacja: [Szybkość nauki](../specs/2026-12-12-szybkosc-nauki-neon.md).
- Punkt odniesienia: [profilowanie](2026-12-12-profilowanie-zapytan-nauki.md) i [pierwsza poprawka](2026-12-12-przyspieszenie-nauki-neon.md).
- Zmiany: wybór cloze pobiera należne powtórki i zaplanowane znaczenia raz; nowe kandydatury wybiera bezpośrednio w bazie z uwzględnieniem dostępnych ćwiczeń. Nie pobiera historii prób i liczników dla każdego kandydata.
- Kontrole: build poprawny; 3 testy PostgreSQL sprawdzające wybór, kolejność FSRS i zapis odpowiedzi przeszły. Na izolowanym schemacie Neon, przy dwóch znaczeniach: odpowiedź 5,57 s, przegląd 1,58 s, kolejny przydział 1,33 s. Poprzedni pomiar kolejnego przydziału wynosił 1,73 s; pojedyncze pomiary zależą od sieci. Testowe dane i plik tymczasowy usunięto.
- Wdrożenie: lokalny kontener przebudowany i uruchomiony; przed restartem nie było aktywnych zadań generowania. Endpoint przeglądu zwrócił HTTP 200 w 1,56 s. Cloud Run nie wdrażano.
- Otwarte: odczyt przeglądu nadal pobiera i waliduje wszystkie ćwiczenia, zapis odpowiedzi pozostaje wielosekundowy. Specyfikacja pozostaje aktywna.
- Wynik: ograniczono zapytania w wyborze cloze; całkowity czas nauki nadal wymaga poprawy.
