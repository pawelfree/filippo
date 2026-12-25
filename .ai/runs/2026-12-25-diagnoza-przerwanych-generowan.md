# Diagnoza przerwanych generowań ćwiczeń

Data: 2026-12-25
Status: zakończony — dokładna przyczyna nieustalona

Cel: wyjaśnić liczbę zadań generowania ćwiczeń oznaczonych jako przerwane, na podstawie dostępnych danych, bez zmiany rekordów.

Działania: sprawdzono nazewnictwo statusu i wcześniejsze diagnozy.

Kontrole: odczytano bazę w transakcji tylko do odczytu. Wśród 20 najnowszych paczek jest 8 nieudanych, 11 gotowych i jedna częściowa. Osiem nieudanych powstało 25 grudnia około 08:00 czasu Warszawy; każda obejmowała 10 znaczeń i miała zapisany identyfikator odpowiedzi OpenAI. Wszystkie mają wyłącznie ogólny komunikat o niepowodzeniu. W chwili odczytu nie było aktywnych paczek. Kod workera zastępuje różne wyjątki tym samym komunikatem, więc dane nie rozstrzygają przyczyny.

Wynik: ustalono skalę i czas niepowodzeń, ale bez logów workera lub szczegółów odpowiedzi OpenAI nie można ustalić źródła błędu ani zbudować pętli odtwarzającej rzeczywistą przyczynę. Narzędzie gcloud nie jest dostępne. Nie zmieniano danych ani nie uruchamiano generowania.

## Uzupełnienie

Logi użytkownika pokazują ukończone odpowiedzi około 08:02 CET. Porównanie jednej odpowiedzi z bazą potwierdza, że należy ona do gotowej paczki. Skorygowano podaną wcześniej godzinę: wartości bazy typu timestamp bez strefy były błędnie interpretowane w lokalnej strefie podczas odczytu. Osiem błędów zapisano około 08:01:09–08:01:20 CET. Próba odczytu zapisanych odpowiedzi przez lokalny klucz OpenAI zwróciła 401 invalid_api_key; nie jest to dowód błędu klucza produkcyjnego. Nie uruchomiono ponownie generowania.
