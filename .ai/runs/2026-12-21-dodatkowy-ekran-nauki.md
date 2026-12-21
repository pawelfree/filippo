# Dodatkowy ekran między ćwiczeniami nauki

- Data: 2026-12-21
- Status: zakończony — diagnoza
- Cel: ustalić przyczynę migającego panelu między ćwiczeniami nauki oraz różnicę względem powtórek.
- Powiązane zapisy: [wcześniejsza poprawka przejścia](2026-12-21-przedwczesny-koniec-nauki.md), [cel dzienny](2026-12-21-ekran-dziennego-celu.md).
- Reprodukcja: `node /private/tmp/filippo-ekran-repro.cjs` z opóźnionym drugim przydziałem: widoczny panel ćwiczenia, ukryta karta, komunikat „Przygotowywanie ćwiczenia…” i przycisk powrotu; po odblokowaniu pojawia się następna karta.
- Przyczyna: po odpowiedzi w trybie nowych znaczeń aplikacja sprawdza cel dzienny, a następnie osobno dostępność i przydział kolejnego ćwiczenia. Na ten czas kod celowo chowa kartę i pokazuje stan przygotowania. W powtórkach odpowiedź może zawierać od razu kolejny przydział.
- Wynik: diagnoza; kod aplikacji nie zmieniony. Sam stan oczekiwania jest techniczny i nie wymaga działania użytkownika.
