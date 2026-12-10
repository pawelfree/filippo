# Odświeżanie powtórek cloze

Data: 2026-12-10
Status: zakończono
Cel: [automatycznie odświeżać dostępność powtórek](../specs/implemented/2026-12-10-odswiezanie-powtorek-cloze.md).
Ustalenie: dotychczas zegar działa tylko po przejściu przez continueLearning; ekran wyboru nie planuje sprawdzenia terminu.
Działania: dodano osobny zegar terminu, kontrolę co 10 minut i odświeżanie widocznej karty; automatyczne wznowienie działa wyłącznie w stanie oczekiwania na powtórkę. Równoległe odczyty są ograniczane, aktywne ćwiczenie nie jest zastępowane.
Weryfikacja: kompilacja interfejsu oraz 31 testów ekranu cloze przeszły; testy obejmują termin, cykl, powrót do karty i równoczesne odświeżenia. Nie uruchamiano serwera ani OpenAI.
