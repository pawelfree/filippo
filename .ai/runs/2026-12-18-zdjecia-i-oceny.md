# Czyszczenie zdjęć i zaznaczenie oceny

Data: 2026-12-18
Status: zakończono, kontrola wizualna otwarta

Cel: umożliwić wyczyszczenie wybranych zdjęć i komunikatu oraz poprawić obramowanie proponowanej oceny na telefonie. Powiązana [specyfikacja zdjęć](../specs/2026-12-17-rozpoznawanie-zdjec-w-tle.md).

Dodano przycisk czyszczenia wyboru i komunikatów, blokowany podczas wysyłania. Nowy wybór również usuwa poprzednie komunikaty. Obramowanie oceny przeniesiono do wnętrza przycisku, by nie przykrywały go sąsiednie przyciski.

Sprawdzenia: build przeglądarki i design systemu oraz 9 testów zdjęć i design systemu przeszły. Sandbox zablokował serwer testowy, ponowienie poza sandboxem przeszło. Host dostępu do przeglądarki był niedostępny, więc wyglądu w przeglądarce nie sprawdzono.

Wynik: poprawki zaimplementowane; pozostaje wizualna kontrola mobilnego widoku.

Przed publikacją przegląd diffu wykrył zmianę niewłaściwego selektora; poprawiono selektor obramowania oceny i przywrócono styl pola odpowiedzi.
Pełna kontrola przed publikacją: `npm run test` — 237 testów poprawnych; `npm run build` — poprawny.
