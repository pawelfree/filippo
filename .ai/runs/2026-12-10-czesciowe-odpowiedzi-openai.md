# Częściowe odpowiedzi i angielska instrukcja

Data: 2026-12-10
Status: zakończono
Cel: [bezpiecznie wykorzystywać poprawną część odpowiedzi OpenAI i skrócić instrukcję](../specs/implemented/2026-12-10-czesciowe-odpowiedzi-openai.md).
Działania: dodano walidację poszczególnych pozycji, scalanie powtórzonych znaczeń, usuwanie pustych fragmentów oraz czytelne podsumowanie w administracji. Przepisano przekazywane reguły na angielski. Bez odpytywania OpenAI ani zmian danych użytkownika.
Weryfikacja: kompilacja; 152 testy pełnego zestawu oraz osobno 19 testów generowania w tle po dodaniu scenariusza integracyjnego. Reguły zmniejszyły się z 24 130 do 12 271 znaków; tokenizera nie było, więc rzeczywisty koszt nie został zmierzony. Działający kontener nie został przebudowany.
