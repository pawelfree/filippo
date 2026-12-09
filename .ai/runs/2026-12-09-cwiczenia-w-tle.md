# Generowanie ćwiczeń w tle

Data: 2026-12-09
Status: zakończono

Cel: przygotowywać ćwiczenia automatycznie w paczkach do 10 znaczeń, ze wznowieniem po restarcie i nieblokującą informacją o błędzie.
Specyfikacja: [generowanie ćwiczeń w tle](../specs/implemented/2026-12-09-generowanie-cwiczen-w-tle.md).

Działania: dodano moduł z wymiennym adapterem danych, kolejkę trwałych paczek i zapis identyfikatora odpowiedzi OpenAI; start przy uruchomieniu, kolejne cykle co 30 minut. Odtwarzanie wznawia odpowiedź po ID; brak lub niedostępność ID powodują ponowne zlecenie. Błędy są zapisywane, pokazują samogasnące powiadomienie i są ponawiane przy następnym cyklu. Historia obejmuje też paczki tła. Dostępne ćwiczenia mają pierwszeństwo, a znaczenie bez ćwiczeń czeka na paczkę bez wysyłania osobnego żądania AI. Zapis chroni przed duplikatami wyników i odblokowuje oczekujące przydziały. Nieprawidłowe dane pojedynczego znaczenia są zapisywane jako błąd i nie blokują pozostałych znaczeń w paczce.

Kontrole: kompilacja, 114/114 testów, w tym 10/10/3, odzyskiwanie ID, błąd i kolejny cykl, niedostępny wynik, blokada duplikatów, izolowanie błędnych danych znaczenia, zapis historii, powiadomienie i uruchomienie w pełnej aplikacji z zastąpionym generatorem. Migracja Prisma sprawdzona na osobnej bazie, po zatrzymaniu aplikacji przez użytkownika zastosowana do jego bazy. Przed i po: 39 znaczeń, 72 ćwiczenia, 28 ocen FSRS, 17 obserwacji, 28 odpowiedzi, 4 zlecenia; kontrola integralności i kluczy obcych poprawna. Kopia w /private/tmp/filippo-przed-generowaniem-w-tle-20261209.sqlite. Nie wysyłano rzeczywistego żądania generowania do OpenAI i nie uruchamiano serwera użytkownika.

Wynik: po uruchomieniu aplikacji generowanie startuje automatycznie; kolejne cykle są co 30 minut.
