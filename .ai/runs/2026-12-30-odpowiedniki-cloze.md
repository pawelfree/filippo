# Polskie odpowiedniki w cloze

Data: 2026-12-30
Status: zakończony

Cel: dodać sekcję „Polskie odpowiedniki” pod znaczeniem na ekranie oceny.
Specyfikacja: [odpowiedniki w rozwiązaniu](../specs/implemented/2026-12-30-odpowiedniki-w-rozwiazaniu-cloze.md).

Działania: sprawdzono wskazane zdjęcie, źródło danych oraz ścieżki nowego i wznowionego przydziału.

Wynik: sekcja pokazuje odpowiedniki właściwego znaczenia po odsłonięciu rozwiązania, także po wznowieniu; bez danych wyświetla informację o braku. Nie zmieniono ocen ani zapisanych znaczeń.

Sprawdzenia: build aplikacji i design systemu, 51 testów widoku cloze, 2 testy integracyjne przydziału na odizolowanej bazie testowej i 2 testy GOV.UK przeszły. Obejrzano działający podgląd ze sztucznymi danymi w Chrome. `git diff --check` bez błędów.

Decyzje i nierozwiązane kwestie: brak. Zmiana nie została wdrożona.
