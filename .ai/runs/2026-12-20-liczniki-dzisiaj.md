# Liczniki na ekranie Dzisiaj

Data: 2026-12-20. Status: ukończono lokalnie.

Cel: uprościć ekran, przywrócić całkowitą liczbę nowych znaczeń i połączyć serie. [Specyfikacja](../specs/implemented/2026-12-20-liczniki-dzisiaj.md).

Ustalenia i działania: `newCount` oznacza dzisiejsze dostępne znaczenia i nadal steruje startem. Dodano odrębną liczbę całej dostępnej puli, zachowując wcześniejsze wymaganie zweryfikowanego ćwiczenia. Ekran ma cztery kafelki, w tym serię obecną i najdłuższą razem. Zachowano niezacommitowane zmiany poprzedniego zadania dotyczącego ustawień.

Kontrole: kompilacja; pełny zestaw 274/274 testów oraz końcowe kontrole zmienionych ścieżek 24/24; test danych obejmujący znaczenie bez ćwiczenia, dostępną pulę większą od paczki i ukończoną paczkę. Sprawdzono cztery kafelki w przeglądarce z fikcyjnymi danymi oraz kontrole GOV.UK. Zmiany pozostają lokalne; nie wdrażano ani nie zmieniano danych produkcyjnych.
