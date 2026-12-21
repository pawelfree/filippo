# Usunięcie powtórzonego nagłówka nauki

Data: 2026-12-22  
Status: zakończony

Cel: usunąć nagłówek „Nauka” między belką a „Wybierz naukę” na ekranie głównym. [Powiązana specyfikacja](../specs/2026-12-09-ekran-dzisiaj-nawigacja.md).

Działania: sprawdzono wskazany zrzut i kod ekranu; nagłówek wyboru pozostaje widoczny i będzie głównym nagłówkiem strony.

Działania: usunięto sekcję „Nauka”; „Wybierz naukę” jest nagłówkiem h1, a tytuły liczników zachowują czytelną hierarchię i dotychczasowe style.

Kontrole: `npm run build:browser` z budowaniem design systemu, 9 testów ekranu i zasobów GOV.UK oraz `git diff --check` zakończyły się poprawnie. Weryfikacja ekranu przez testowy DOM; nie sprawdzono na urządzeniu.

Wynik: zbędny napis usunięty. Nierozwiązane problemy: brak znanych.
