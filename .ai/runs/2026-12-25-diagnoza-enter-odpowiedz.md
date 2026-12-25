# Diagnoza zatwierdzania odpowiedzi Enterem

- Data: 2026-12-25
- Status: zakończony
- Cel: sprawdzić, czy błędna ostatnia litera powoduje przejście dalej bez ostrzeżenia.
- Powiązana specyfikacja: brak; analiza istniejącego zachowania.
- Działania: sprawdzono obsługę formularza i ocenę długości, przygotowano tymczasowy test ekranu cloze w jsdom; test usunięto po diagnozie.
- Kontrola: dla oczekiwanego „casa” i wpisu „casx” przed zatwierdzeniem ostatnia litera jest czerwona, a pierwsze zatwierdzenie przełącza na przepisywanie „casa” bez ostrzeżenia; test potwierdzający przeszedł. Asercja oczekująca ostrzeżenia nie przeszła. Test symulował zdarzenie submit formularza, nie fizyczny klawisz ani rzeczywistą przeglądarkę.
- Decyzja: bez zmian zachowania; użytkownik poprosił o potwierdzenie.
- Wynik: ostrzeżenie dotyczy tylko odpowiedzi krótszych od wzorca, nie odpowiedzi pełnej długości z błędnym znakiem. Pierwsze zatwierdzenie otwiera korektę, a nie zapisuje jeszcze odpowiedzi na serwerze.
- Nierozstrzygnięte: oczekiwana obsługa błędnego znaku po zatwierdzeniu oraz możliwy wpływ konkretnej przeglądarki lub klawiatury użytkownika.
