# Diagnoza podpowiedzi znaczenia cloze

Data: 2026-12-10
Status: zakończono z ograniczeniem diagnostycznym
Cel: sprawdzić, dlaczego podpowiedź wskazuje brak polskiego znaczenia mimo jego obecności w słowniku.
Powiązana specyfikacja: [podpowiedź znaczenia](../specs/implemented/2026-12-10-podpowiedz-znaczenia-cloze.md).
Ustalenia: odczyt bazy tylko do odczytu potwierdził polskie wyjaśnienie dla przydziałów ćwiczenia i dla znaczenia pokazanego w słowniku; są to różne rekordy tego samego hasła. Widok wyświetla komunikat o braku również wtedy, gdy pole meaningPl nie dotarło z serwera. Aktualny kod serwera przekazuje je dla przydziału.
Ograniczenie: nie sprawdzono odpowiedzi działającego serwera ani wersji jego procesu; przyczyny braku pola nie potwierdzono. Możliwa jest starsza wersja procesu serwera. Kodu aplikacji ani danych nie zmieniono.
