document.body.classList.add('js-enabled');
if ('noModule' in HTMLScriptElement.prototype) {
  document.body.classList.add('govuk-frontend-supported');
  const modulePath = '/assets/govuk-frontend.min.js';
  const govuk: { initAll: () => void } = await import(modulePath);
  govuk.initAll();
}

export {};
