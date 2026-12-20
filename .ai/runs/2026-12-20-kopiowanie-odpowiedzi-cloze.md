# Kopiowanie odpowiedzi i zdania cloze

Data: 2026-12-20  
Status: zakończony

Cel: dodać kopiowanie wpisanych fragmentów i włoskiego zdania na ekranie nauki.

Specyfikacja: [kopiowanie odpowiedzi](../specs/implemented/2026-12-20-kopiowanie-odpowiedzi-cloze.md).

Ustalenia: poprawna odpowiedź może od razu przejść do następnego ćwiczenia, dlatego kopiowanie musi być dostępne przed zatwierdzeniem.

Działania: dodano przyciski i komunikaty schowka; zdanie składane jest z tekstu ćwiczenia i wpisanych luk, a w etapie oceny z wyświetlanej poprawnej odpowiedzi. Enter na przycisku kopiowania nie zatwierdza oceny.

Sprawdzenia: `npm run build` zakończony powodzeniem; 47 testów ekranu nauki i zasobów GOV.UK zakończonych powodzeniem. Wygląd sprawdzono w Chrome na tymczasowym lokalnym ćwiczeniu. Pierwsza próba testu zasobów nie mogła otworzyć portu w sandboxie; ponowienie z dostępem do localhost przeszło.

Nierozwiązane problemy: brak. Wynik: funkcja dostępna w lokalnych zmianach.
