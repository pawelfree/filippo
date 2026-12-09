# Ustawienie kursora w polu odpowiedzi

Data: 2026-12-09
Status: zakończono

Cel: po wyświetleniu ćwiczenia skierować kursor do pola odpowiedzi.
Specyfikacja: [ocena cloze](../specs/2026-12-09-cloze-feedback-i-ocena-fsrs.md).
Działania: ustawianie fokusu przeniesiono po odblokowaniu pola; dotyczy tylko etapu wpisywania i nie narusza oczekującej odpowiedzi.
Kontrole: test początkowo odtworzył brak fokusu; po poprawce testy ekranu 24/24 i kompilacja przeglądarki przeszły. Nie uruchamiano serwera.
Wynik: pierwsze pole otrzymuje fokus po pokazaniu pierwszego i następnego ćwiczenia.
