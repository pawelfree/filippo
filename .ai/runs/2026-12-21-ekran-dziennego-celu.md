# Ekran dziennego celu

- Data: 2026-12-21
- Status: zakończony
- Cel: jednorazowo pokazać ukończenie dziennej paczki i wrócić do ekranu głównego.
- Specyfikacja: [ekran dziennego celu](../specs/implemented/2026-12-21-ekran-dziennego-celu.md).
- Działania: dodano migrację znacznika powiadomienia, rozpoznanie odpowiedzi kończącej niepustą paczkę i ekran z powrotem do strony głównej. Ponowienie tego samego zdarzenia zachowuje idempotencję; znacznik widoku pozwala wrócić po odświeżeniu.
- Kontrole: `npm run db:generate`, `npm run build`; 50 testów ekranu i logiki celu, 14 testów dziennych planów w izolowanej bazie PostgreSQL oraz 2 testy GOV.UK — poprawnie. Mobilny Chrome: ekran celu i przejście na stronę główną sprawdzone z danymi testowymi.
- Decyzja: krótsza dostępna paczka liczy się zgodnie z zasadami serii; dodatkowe znaczenia i powtórki nie wywołują nowego ekranu.
- Ograniczenia: migracji nie uruchamiano na produkcyjnej bazie; wymagana przy wdrożeniu.
- Wynik: wdrożono i zweryfikowano jednorazowy ekran.
