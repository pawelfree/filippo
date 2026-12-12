# Apostrof w odpowiedziach cloze

- Data: 2026-12-12
- Status: zakończono lokalne wdrożenie
- Cel: traktować prosty i typograficzny apostrof jako równoważne podczas nauki i oceny odpowiedzi, także przy przepisywaniu poprawnej odpowiedzi.
- Potwierdzono w bazie, że aktywne ćwiczenie ma klucz z typograficznym apostrofem; użytkownik wpisał zwykły apostrof.
- Przyczyna: interfejs i serwer porównywały znaki dosłownie; w bazie był `’`, podczas gdy wpisany został `'`.
- Znormalizowano typograficzne warianty apostrofu w porównaniach przy wpisywaniu, przepisywaniu, przygotowaniu odpowiedzi i ocenie serwerowej. Pominięcie apostrofu nadal jest błędem; treści ćwiczeń ani historia nie zostały zmienione.
- Test regresyjny najpierw odtworzył błąd w widoku i w ocenie; potem przeszły 39 testów ekranu i oceny oraz 24 testy przydziałów, w tym zapis odpowiedzi na izolowanej gałęzi Neon. Build oraz git diff --check poprawne.
- Uruchomiono lokalny obraz. Działający serwer przyjmuje zwykły apostrof i odrzuca jego brak, a oba skrypty przeglądarki są dostępne. Wersji chmurowej nie wdrażano.
- Przed restartem stwierdzono stare zlecenie w tle sprzed aktualnego procesu, bez identyfikatora odpowiedzi, niezaktualizowane od utworzenia. Przy starcie aplikacja obsługuje takie zlecenia jako przerwane.
