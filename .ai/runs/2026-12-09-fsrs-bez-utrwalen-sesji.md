# Nauka wyłącznie według FSRS

Data: 2026-12-09
Status: zakończono

Cel: zastąpić kolejkę utrwaleń i sesji planowaniem FSRS, zachować rotację ćwiczeń i nie duplikować obserwacji gramatycznych.
Specyfikacja: [FSRS bez utrwaleń sesji](../specs/implemented/2026-12-09-fsrs-bez-utrwalen-sesji.md).

Działania: usunięto planowanie własnych utrwaleń; każda ocena zapisuje FSRS, a bieżący ekran przechodzi do następnego dostępnego zadania lub czeka na termin FSRS. Zachowano ostatnie ćwiczenie dla powrotu tego samego dnia i rotację w kolejnym dniu. Profil otrzymuje pierwszą obserwację ćwiczenia danego dnia. Usunięto prognozę własnych utrwaleń. Stare, powtórzone pozycje są pomijane, a odrzucone odpowiedzi pozostają zapisane lokalnie do decyzji użytkownika. Techniczne rekordy przydziałów nadal zapewniają idempotencję i przygotowanie ćwiczeń.

Kontrole: `npm run build`, pełny zestaw 94/94 testów, w tym izolowane API, rotacja, dwie oceny FSRS i jedna obserwacja tego samego dnia, wznowienie, odrzucona odpowiedź i automatyczne przejście. Realnego API OpenAI ani testu wizualnego nie uruchamiano. Port 3000 nie był używany.

Wynik: FSRS steruje terminami kolejnych odpowiedzi; historyczne dane pozostają zachowane.
