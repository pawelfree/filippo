# Termin powtórki przy nowych znaczeniach

Data: 2026-12-10
Status: zakończono
Cel: zachować informację o najbliższej przyszłej powtórce, gdy dostępne są nowe znaczenia i użytkownik nie rozpoczyna ich nauki.
Przyczyna: ekrany wybierały komunikat o nowych znaczeniach zamiast terminu, mimo że serwer podawał oba dane. Poprawiono ekran Dzisiaj i wybór nauki.
Weryfikacja: test odtworzył brak terminu przed poprawką; po zmianie kompilacja interfejsu i 40 testów ekranów przeszły. Bez zmian w danych FSRS.
