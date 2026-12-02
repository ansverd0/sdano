/* Лендинг: подстановка настроек, переключатель тарифа, появление секций */
(function () {
  'use strict';
  const cfg = window.SDANO || {};

  const setText = (sel, value) => {
    document.querySelectorAll(sel).forEach((el) => { el.textContent = value; });
  };

  setText('[data-year]', new Date().getFullYear());
  if (cfg.legalName) setText('[data-cfg-legal]', cfg.legalName);
  document.querySelectorAll('[data-cfg-mail]').forEach((a) => {
    if (!cfg.email) return;
    a.textContent = cfg.email;
    a.href = 'mailto:' + cfg.email;
  });

  // цены
  const proPrice = document.querySelector('[data-price-pro]');
  const period = document.querySelector('[data-period]');
  const note = document.querySelector('[data-price-note]');
  const toggle = document.querySelector('.toggle');
  const cta = document.querySelector('[data-pro-cta]');
  if (proPrice && cfg.priceMonth) {
    const show = (plan) => {
      const term = plan === 'term';
      const price = term ? cfg.priceTerm : cfg.priceMonth;
      const months = cfg.termMonths || 5;
      proPrice.textContent = price;
      if (period) period.textContent = term ? '₽ / семестр' : '₽ / месяц';
      if (note) {
        note.textContent = term
          ? '≈ ' + Math.round(price / months) + ' ₽/мес · ' + months + ' месяцев доступа'
          : 'отменить можно в любой момент';
      }
      if (cta) cta.href = 'app.html?upgrade=1&plan=' + plan;
      if (toggle) {
        toggle.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.plan === plan));
      }
    };
    show('month');
    if (toggle) {
      toggle.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-plan]');
        if (b) show(b.dataset.plan);
      });
    }
  }
})();
