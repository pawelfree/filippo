# Pusta odpowiedź aktywnego ćwiczenia

Data: 2026-12-10
Status: zakończono
Cel: naprawić bezpośrednie rozpoczęcie nowych znaczeń po pustej odpowiedzi endpointu aktywnego ćwiczenia.
Przyczyna: endpoint aktywnego przydziału przy braku przydziału zwraca pustą treść; wcześniejszy test zastąpił ją obiektem JSON null, a przeglądarka zgłaszała błąd podczas parsowania.
Działania: użyto odpowiedzi /api/today z jawnym polem activeAssignment; zachowano ochronę oczekujących odpowiedzi i aktywnego ćwiczenia.
Weryfikacja: test z rzeczywistym serwerem i izolowaną bazą odtworzył błąd przed poprawką, a po niej przeszedł wraz z 41 testami ekranów. Serwer testowy używał losowego portu i został zamknięty; danych użytkownika nie zmieniano.
