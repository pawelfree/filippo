(() => {
  const dialog = document.getElementById('report-info-dialog') as HTMLDialogElement;
  const message = document.getElementById('report-info-message')!;
  let opener: HTMLButtonElement | null = null;
  let requestNumber = 0;
  (window as any).reportInfoButton = (text: string | (() => Promise<string>), key: string) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = 'Pokaż'; button.dataset.reportInfo = key;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', 'Pokaż informację o zadaniu');
    button.addEventListener('click', () => {
      opener = button; const requestId = ++requestNumber; message.textContent = 'Wczytywanie…'; dialog.showModal();
      Promise.resolve().then(() => typeof text === 'function' ? text() : text).then(value => { if (opener === button && requestId === requestNumber && dialog.open) message.textContent = value || 'Brak informacji.'; }).catch(() => { if (opener === button && requestId === requestNumber && dialog.open) message.textContent = 'Nie udało się odczytać informacji.'; });
    });
    return button;
  };
  dialog.addEventListener('close', () => {
    requestNumber++;
    const replacement = opener?.isConnected ? opener : [...document.querySelectorAll<HTMLButtonElement>('[data-report-info]')].find(item => item.dataset.reportInfo === opener?.dataset.reportInfo);
    const source = opener?.dataset.reportInfo?.split(':', 1)[0];
    const fallbackId: Record<string, string> = { meaning: 'lexical-job-refresh', exercise: 'cloze-history-refresh', photo: 'photo-job-refresh' };
    (replacement || (source ? document.getElementById(fallbackId[source]) : null))?.focus(); opener = null;
  });
})();
