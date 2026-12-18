(() => {
  const dialog = document.getElementById('report-info-dialog') as HTMLDialogElement;
  const message = document.getElementById('report-info-message')!;
  let opener: HTMLButtonElement | null = null;
  (window as any).reportInfoButton = (text: string, key: string) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = 'Pokaż'; button.dataset.reportInfo = key;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', 'Pokaż informację o zadaniu');
    button.addEventListener('click', () => { opener = button; message.textContent = text; dialog.showModal(); });
    return button;
  };
  dialog.addEventListener('close', () => {
    const replacement = opener?.isConnected ? opener : [...document.querySelectorAll<HTMLButtonElement>('[data-report-info]')].find(item => item.dataset.reportInfo === opener?.dataset.reportInfo);
    const source = opener?.dataset.reportInfo?.split(':', 1)[0];
    const fallbackId: Record<string, string> = { meaning: 'lexical-job-refresh', exercise: 'cloze-history-refresh', photo: 'photo-job-refresh' };
    (replacement || (source ? document.getElementById(fallbackId[source]) : null))?.focus(); opener = null;
  });
})();
