# Wykorzystanie gotowych ćwiczeń cloze

Status: implemented
Implemented: 2026-12-10 — dostępne ćwiczenia są ponownie wykorzystywane, a nieaktualne przydziały pomijane.
Created: 2026-12-10

## Problem
Stare nieudane zlecenie potrafi pojawić się na ekranie nauki po zapisaniu ćwiczeń i późniejszym ocenieniu znaczenia. Po wykorzystaniu ćwiczeń aplikacja zleca ich generowanie mimo istnienia gotowych zadań.

## Zamierzone zachowanie
Jeśli istnieje poprawne ćwiczenie znaczenia, nauka korzysta z niego bez zlecania OpenAI: tego samego dnia z ostatniego, później w pierwszej kolejności z niewykorzystanego lub innego, a po wyczerpaniu puli ponownie z dostępnych. Stary przydział zastąpiony nowszą oceną nie jest oferowany jako aktywny ani jako błąd; jeśli nie ma nowszej oceny, nieudany przydział może skorzystać z gotowego ćwiczenia. Niedokończone zlecenia nie wysyłają nowego żądania, jeżeli ćwiczenie już istnieje. Nie zmieniać historii i ocen.

## Zakres i kryteria
- [x] Stare błędy po późniejszej ocenie nie blokują nauki ani nie wyświetlają się jako aktywny przydział.
- [x] Gotowe ćwiczenie jest wykorzystywane zamiast generowania, w tym po wykorzystaniu całej puli oraz przy ponowieniu wcześniej utworzonego zlecenia.
- [x] Zachowana jest reguła ostatniego ćwiczenia w tym samym dniu i pierwszeństwo niewykorzystanych w późniejszym dniu.
- [x] Testy przypadków częściowych, starego przydziału, kolejki i nowego wyboru; dane użytkownika nie są zmieniane podczas testów.

## Otwarte pytania
Brak.
