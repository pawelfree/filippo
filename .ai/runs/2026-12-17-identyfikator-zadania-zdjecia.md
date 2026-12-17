# Identyfikator zadania rozpoznawania zdjęć

- Data: 2026-12-17
- Status: zakończony
- Cel: pokazywać rozpoznane słowa po kliknięciu identyfikatora zadania.
- Specyfikacja: [rozpoznawanie zdjęć w tle](../specs/2026-12-17-rozpoznawanie-zdjec-w-tle.md).
- Działanie: dodano kolumnę z identyfikatorem i okno rozpoznanych słów, usuwając rozwijany tekst z wyniku; zachowano komunikaty, statystyki i powrót fokusu.
- Kontrole: `npm run build:browser`; testy rozpoznawania zdjęć i historii znaczeń (11), testy GOV.UK (2) — zaliczone. Interakcję okna sprawdzono w JSDOM.
- Wynik: zmiana lokalna, bez wdrożenia do GCP. Nierozwiązane problemy: brak.
