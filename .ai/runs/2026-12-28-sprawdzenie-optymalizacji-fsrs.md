# Sprawdzenie optymalizacji FSRS

Data: 2026-12-28
Status: w toku

Cel: ustalić dostępność optymalizatora FSRS-7 i przydatność historii powtórek, bez zmieniania konfiguracji.
Powiązana specyfikacja: [Integracja FSRS](../specs/implemented/2026-10-26-fsrs-integration.md).

Działania: sprawdzenie dokumentacji optymalizatora i zagregowanych danych historii.

Wyniki: dokumentacja `@open-spaced-repetition/binding` opisuje trening FSRS-7 i ocenę na podziale czasowym. Historia zawiera identyfikatory znaczeń, daty i oceny oraz wielokrotne powtórki na różnych odstępach. Krótki okres obserwacji ogranicza ocenę długich odstępów. Faktyczna konwersja, trening i porównanie wyników nie zostały uruchomione.

Decyzja i wynik: optymalizacja jest technicznie możliwa do zbadania; jakość wag wymaga oceny na danych. Nie zmieniono konfiguracji ani historii. Status: zakończony.
