# Ponawianie zawieszonych generowań znaczeń

- Data: 2026-12-22
- Status: zakończono lokalnie; oczekuje wdrożenia
- Cel: zakończyć nadmiernie długie generowanie znaczeń i umożliwić użytkownikowi jego ponowienie.
- Powiązanie: [generowanie w tle](../specs/implemented/2026-12-17-generowanie-znaczen-openai-background.md).
- Ustalenie: odroczony odczyt ma przyszły `leaseUntil`, ale pusty `leaseToken`; kontrola limitu traktuje go jak aktywną pracę.
- Działania: dodano test odtwarzający zawieszenie, poprawiono rozpoznanie aktywnej dzierżawy i komunikat po przekroczeniu limitu; istniejący przycisk ponawiania tworzy nowe zadanie z tym samym wejściem.
- Sprawdzenia: test reprodukcyjny początkowo nie przechodził, po poprawce przeszedł; build i 25 testów kolejki, generowania oraz interfejsu przeszły.
- Wynik: po wdrożeniu przeterminowane zadanie zostanie oznaczone jako przerwane przy kolejnym odczycie, o ile nie zakończy się wcześniej, a użytkownik będzie mógł je ponowić w administracji. Wdrożenia nie wykonano.
