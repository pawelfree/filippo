# Dzienna paczka nowych znaczeń i serie

Status: implemented. Utworzono i ukończono: 2026-12-20; przeniesiono po spełnieniu kryteriów i testach.

Aktualizacja 2026-12-20: położenie formularza i maksymalną liczbę zmieniono w [specyfikacji ustawień paczki](2026-12-20-ustawienia-paczki-limit.md).

Aktualizacja 2026-12-20: układ i zakres liczników ekranu zmieniono w [specyfikacji liczników Dzisiaj](2026-12-20-liczniki-dzisiaj.md).

Aktualizacja 2026-12-20: dzienna paczka nie ogranicza dalszej nauki nowych znaczeń; zobacz [zmianę](2026-12-20-nauka-po-dziennym-celu.md).

## Problem i zachowanie

Użytkownik chce stałą dzienną paczkę nowych znaczeń, ustawianą liczbę znaczeń oraz liczniki serii dni ukończenia paczki. Domyślna liczba to 30. Każde znaczenie ma dostępne zweryfikowane ćwiczenie; powtórki FSRS pozostają niezależne.

Niedokończone znaczenia przechodzą do kolejnej paczki, uzupełnianej do ustawionej liczby; niewykonana paczka jest zachowana. Dzienny cel i lista są trwałe po utworzeniu, a zmiana ustawienia wpływa na kolejny dzień. Gdy znaczenie zostało usunięte lub ukończone poprzedniego dnia z opóźnionym zapisem, aplikacja zastępuje je innym dostępnym znaczeniem, aby nie pozostawić niewykonalnej pozycji. Wykonanie całej paczki zalicza dzień, mniejszej także gdy więcej znaczeń nie było dostępnych. Dzień bez dostępnych nowych znaczeń nie wydłuża ani nie przerywa serii. Niewykonana paczka przerywa serię. Dni liczone są według czasu warszawskiego.

## Zakres i kryteria

- [x] Trwałe ustawienie z domyślną wartością 30 i formularzem; zmiana nie przepisuje dzisiejszego celu.
- [x] Trwała lista dzienna: wybór tylko nowych znaczeń ze zweryfikowanym ćwiczeniem, kontynuacja i uzupełnianie bez duplikatów, również po restarcie i w równoległych żądaniach.
- [x] Nauka nowych znaczeń i liczniki uwzględniają dzienną paczkę; powtórki i rozpoczęte przydziały działają niezależnie.
- [x] Postęp, obecna i najdłuższa seria widoczne na ekranie Dzisiaj; bez powtórnego liczenia jednej próby.
- [x] Reset nauki usuwa stan paczek i serii, zachowując ustawienie; historyczne dane sprzed funkcji nie przedstawiają fikcyjnych paczek.
- [x] Testy dla przejścia dnia, zera, mniejszej paczki, ustawienia, ponowień, równoległości i interfejsu; migracja i design-system checks.

## Otwarte pytania i założenia

Historię serii liczymy od uruchomienia funkcji, ponieważ nie ma historycznych list i brak dowodu, jaki był cel każdego dnia. Znaczenia wykonane tego samego dnia przed utworzeniem pierwszej paczki zaliczają się do niej. Harmonogram przygotowuje dzienną migawkę także bez otwierania strony. Gdy mimo tego brakuje migawki całego dnia, nie da się ustalić, czy nic nie było dostępne: nie zgadujemy wyniku, przerywamy ciąg potwierdzonych dni i pokazujemy informację o niepełnej historii. Pusta paczka może zostać uzupełniona tego dnia, jeśli pojawią się pierwsze dostępne znaczenia; nie zmienia to już ustalonego celu.

[Dziennik](../../runs/2026-12-20-dzienna-paczka-nowych-znaczen.md).
