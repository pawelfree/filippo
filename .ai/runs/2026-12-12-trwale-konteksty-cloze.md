# Trwałe konteksty cloze

- Data: 2026-12-12
- Status: zakończono lokalne wdrożenie
- Cel: zmienić rotację ćwiczeń zgodnie z zasadą trzech poprawnych pierwszych odpowiedzi w różnych dniach.
- Specyfikacja: [Trwałe konteksty](../specs/implemented/2026-12-12-trwale-konteksty-cloze.md).
- Użytkownik uprzednio wyczyścił znaczniki użycia; zachować historię i stan FSRS.
- Wybór uwzględnia pierwszą odpowiedź każdego dnia Warszawy, trzy poprawne dni, kontynuację tego samego dnia i reset znaczników. Termin nadal wyznacza FSRS; dawna historia pozostaje.
- Przy wyczerpaniu puli worker przygotowuje kolejną paczkę; dostępność i licznik wykluczają znaczenia oczekujące na ćwiczenie. Komunikat nie przedstawia ich jako ukończone.
- Weryfikacja: 22/22 testy przydziałów, 20/20 generowania w tle, 36/36 ekranu cloze; build i git diff --check poprawne. Testy bazy korzystały z izolowanego schematu gałęzi testowej.
- Lokalny kontener przebudowany i uruchomiony; GET /api/study/overview HTTP 200 w 0,058 s. Wersji chmurowej nie wdrażano.
