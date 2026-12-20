# Liczniki na ekranie Dzisiaj

Status: implemented. Utworzono i ukończono: 2026-12-20; przeniesiono po spełnieniu kryteriów i testach.

## Problem i zachowanie

Ekran Dzisiaj powiela informacje z dziennej paczki i utracił całkowitą liczbę nowych znaczeń. Pokazuje cztery kafelki: należne powtórki, wszystkie dostępne nowe znaczenia, postęp dziennej paczki oraz jedną serię w formacie obecna/najdłuższa. Całkowity licznik przywraca wcześniejsze znaczenie: obejmuje nierozpoczęte znaczenia z dostępnym zweryfikowanym ćwiczeniem, bez ograniczenia do dzisiejszej paczki. Aktualizacja 2026-12-20: dostępność rozpoczęcia nauki obejmuje także znaczenia poza paczką; zobacz [zmianę](2026-12-20-nauka-po-dziennym-celu.md).

## Zakres i kryteria

- [x] Usunięto kafelki „Cel na dziś” i „Nowe znaczenia do zrobienia”; dzienna paczka i powtórki pozostały czytelne.
- [x] Licznik wszystkich dostępnych nowych znaczeń nie jest ograniczony do paczki i nie obejmuje znaczeń już rozpoczętych ani bez dostępnego zweryfikowanego ćwiczenia.
- [x] Jednoznaczny kafelek pokazuje obecną i najdłuższą serię w postaci liczba/liczba.
- [x] Start nauki uwzględnia wszystkie dostępne nowe znaczenia; testy i kontrola interfejsu przechodzą.

Otwarte pytania: brak. [Paczki i serie](2026-12-20-dzienna-paczka-nowych-znaczen.md); [dziennik](../../runs/2026-12-20-liczniki-dzisiaj.md).
