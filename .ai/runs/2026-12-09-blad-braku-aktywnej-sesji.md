# Błąd opcji przy braku aktywnej sesji

Date: 2026-12-09
Status: complete

## Cel i ustalenia

Usunąć blokadę opcji nauki, gdy brak aktywnej sesji. Działający endpoint `/api/cloze/active-session` zwraca wtedy HTTP 200 bez treści, a ekran próbuje odczytać odpowiedź jako JSON. Dane i uruchomiony serwer użytkownika pozostają bez zmian.

## Wynik i kontrole

Test z rzeczywistym API i osobną bazą najpierw odtworzył błąd. Ekran korzysta teraz ze stanu sesji zwracanego w JSON przez `/api/today`; brak sesji nie jest awarią. Przy trwającym generowaniu lub błędzie odczytu blokada nadal działa.

Test integracyjny i 18 testów ekranu przeszły. Po odświeżeniu oryginalnej karty w Safari komunikat zniknął i przycisk „Rozpocznij nowe” jest aktywny. Nie uruchomiono dodatkowego serwera ani nie rozpoczęto sesji użytkownika.
