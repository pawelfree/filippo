# Oczyszczenie profilu gramatycznego

Data: 2026-12-10
Status: zakończono lokalnie
Cel: usunąć przykładowe oceny i szacowany poziom z profilu bazowego, zachowując rzeczywiste obserwacje, odpowiedzi i FSRS.

Działania: sprawdzono schemat profilu i sposób odtwarzania obserwacji. Zresetowano trzy przykładowo ocenione warianty do neutralnych wartości początkowych, usunięto przykładowe trudności oraz fikcyjne A2. Czas utworzenia ustawiono na datę najwcześniejszej zapisanej obserwacji. Kopia poprzedniego pliku znajduje się w /private/tmp/filippo-przed-czyszczeniem-profilu-20261210.json. Bazy nie modyfikowano.

Kontrole: weryfikacja schematu i zgodności z taksonomią, odtworzenie profilu z bazy: 348 wariantów bazowych bez przykładowych ocen, 45 zapisanych obserwacji odzwierciedlonych w profilu, 16 ocenionych wariantów; poziom ogólny nieoszacowany. Wszystkie 130 testów przeszły. Nie uruchomiono aplikacji ani portu 3000.

Wynik: profil po uruchomieniu serwera opiera się na faktycznie zapisanych obserwacjach. Istniejące ćwiczenia i oceny pozostają zachowane; poziom CEFR nie jest automatycznie wyliczany.
