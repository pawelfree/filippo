# Structured Outputs dla ćwiczeń

Data: 2026-12-10
Status: zakończono lokalnie

Cel: wymusić strukturę odpowiedzi OpenAI, zachowując istniejącą walidację, semantykę ćwiczeń i wznowienie generowania. Kontekst: [generowanie ćwiczeń w tle](../specs/implemented/2026-12-09-generowanie-cwiczen-w-tle.md).

Działania: sprawdzono dokumentację Structured Outputs. Dodano zamknięty schemat transportowy z wymaganymi polami, wariantami i listą fragmentów odpowiedzi, przekazywany przez `text.format` w trybie ścisłym. Instrukcja wyjaśnia format transportowy; adapter przekształca go na dotychczasowe klucze i obserwacje. Zachowano sprawdzanie schematu wewnętrznego, zgodności znaczeń i poprawności ćwiczeń oraz odczyt starszych zleceń. Dodano obsługę odmowy; log odpowiedzi ograniczono do metadanych.

Kontrole: kompilacja udana, 117/117 testów; sprawdzono m.in. schemat żądania, wiele luk, częściowy wynik, zduplikowane luki, odmowę, niepełną odpowiedź i wznowienie starego zlecenia. Testy używają atrap OpenAI. Nie wysłano rzeczywistego płatnego żądania, nie uruchomiono aplikacji ani portu 3000.

Wynik: nowe zlecenia żądają odpowiedzi zgodnej ze schematem. Akceptacja schematu przez rzeczywiste API i jakość wygenerowanych ćwiczeń wymagają potwierdzenia po uruchomieniu przez użytkownika.
