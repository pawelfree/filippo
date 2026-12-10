# Usunięcie licznika niesklasyfikowanych ocen

Data: 2026-12-10
Status: zakończono lokalnie
Cel: usunąć komunikat oraz obliczanie technicznego licznika bez klasyfikacji ze statystyk nauki.
Specyfikacja: [statystyki nauki](../specs/implemented/2026-10-26-fsrs-learning-statistics.md).
Działania: usunięto licznik z agregacji, kontraktu odpowiedzi, interfejsu i specyfikacji. Niesklasyfikowane oceny nadal są uwzględniane w wyniku ogólnym, ale nie są zaliczane do należnych powtórek.
Kontrole: kompilacja i 130/130 testów. Nie uruchomiono aplikacji ani portu 3000.
Wynik: użytkownik nie widzi licznika, a aplikacja go nie oblicza.
