# Naprawa błędu ekranu Dzisiaj

Date: 2026-12-09
Status: complete

## Cel

Odtworzyć i usunąć błąd widoczny po otwarciu ekranu [Dzisiaj](../specs/2026-12-09-ekran-dzisiaj-nawigacja.md), bez naruszania danych nauki.

## Ustalenia

- Działający lokalnie endpoint `GET /api/today` zwraca stronę HTML z kodem 200 zamiast JSON. Uruchomiony proces `npm start` rozpoczął pracę przed zmianami kodu serwera.
- Przyczyną był stary, wciąż działający proces `npm start`; nowy frontend otrzymywał HTML z mechanizmu statycznych stron zamiast danych JSON z nowego endpointu.
- Dodano test odtwarzający niezgodny format i polski komunikat z instrukcją ponownego uruchomienia. Test najpierw nie przeszedł, następnie przeszedł po poprawce.
- Przed restartem sprawdzono brak zadań generowania w kolejce lub w trakcie pracy. Zbudowano aplikację i ponownie uruchomiono lokalny serwer.
- `GET /api/today` w działającej aplikacji odpowiada teraz `200 application/json`; `node --import tsx --test tests/today-screen.test.ts`: 5 testów przeszło; `npm run build`: poprawny.
- Nie zmieniano ręcznie danych nauki. Dostęp do przeglądarki nadal nie był dostępny, więc weryfikacja rzeczywistego ekranu po odświeżeniu pozostaje po stronie użytkownika.
