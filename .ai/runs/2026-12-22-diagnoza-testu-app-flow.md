# Diagnoza błędu testu aplikacji

- Data: 2026-12-22
- Status: zakończono diagnostykę; przyczyna niepotwierdzona
- Cel: ustalić przyczynę błędu testu integracyjnego blokującego wdrożenie poprawki generowania znaczeń.
- Powiązanie: [poprawka generowania](2026-12-22-ponawianie-zawieszonych-znaczen.md).
- Wynik CI: 280/281 testów przeszło; `app-flow.test.ts` oczekiwał jednego ukończonego znaczenia, otrzymał zero.
- Sprawdzenie: pojedyncze uruchomienie `tests/app-flow.test.ts` na izolowanej bazie zakończyło się pomyślnie. Nie uruchamiano ponownie całego zestawu.
- Obserwacja: `DailyStudyPlan.ensure` odczytuje stan FSRS i ukończone odpowiedzi osobnymi zapytaniami; możliwy jest niespójny odczyt podczas równoczesnego zapisu. Nie ustalono, czy to przyczyna błędu CI.
- Wynik: wdrożenie zostało zatrzymane przez CI; wymaga dalszej diagnostyki powtarzalnego scenariusza albo ponowienia testów. Nie zmieniano kodu aplikacji.
