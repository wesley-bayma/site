/* Calculadora "Quanto custa o cliente que desiste"
   Tudo roda no navegador. Nada é enviado, salvo ou rastreado. */
(() => {
  const form = document.getElementById('calc-form');
  if (!form) return;

  const $ = (id) => document.getElementById(id);
  const inputs = { a: $('c-a'), b: $('c-b'), c: $('c-c'), d: $('c-d') };
  const range = $('c-r');
  const rangeOut = $('c-r-out');
  const results = $('calc-results');
  const wait = $('calc-wait');
  const out = {};
  results.querySelectorAll('[data-out]').forEach((el) => { out[el.dataset.out] = el; });

  const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0, minimumFractionDigits: 0 });
  const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  const umaCasa = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const brl = (v) => reais.format(Math.round(v)).replace(/\s/g, ' ');

  const touched = new Set();
  const digits = (s) => s.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 9);
  const num = (el) => { const d = digits(el.value); return d ? Number(d) : 0; };

  // máscara: só dígitos; no valor, R$ com separador de milhar
  function mask(el) {
    const d = digits(el.value);
    if (el === inputs.d) el.value = d ? 'R$ ' + inteiro.format(Number(d)) : '';
    else el.value = d;
  }

  function setError(key, msg) {
    const field = inputs[key].closest('.field');
    const err = $('e-' + key);
    const show = Boolean(msg) && touched.has(key);
    field.classList.toggle('is-invalid', show);
    inputs[key].setAttribute('aria-invalid', show ? 'true' : 'false');
    err.textContent = show ? msg : '';
    err.hidden = !show;
  }

  function plural(n, um, varios) { return n === 1 ? um : varios; }

  function update() {
    const A = num(inputs.a), B = num(inputs.b), C = num(inputs.c), D = num(inputs.d);
    const r10 = Number(range.value);
    const R = r10 / 10;
    const zero = 'Coloque um número maior que zero.';
    const errs = {
      a: A > 0 ? '' : zero,
      b: B > 0 ? (B > A && A > 0 ? 'O número de orçamentos não pode passar o de pessoas que chamaram.' : '') : zero,
      c: C > 0 ? (C > B && B > 0 ? 'O número de vendas não pode passar o de orçamentos.' : '') : zero,
      d: D > 0 ? '' : 'Coloque um valor maior que zero.',
    };
    Object.keys(errs).forEach((k) => setError(k, errs[k]));

    const label = r10 + ' de cada 10';
    rangeOut.textContent = label;
    range.setAttribute('aria-valuetext', label);

    const ok = Object.values(errs).every((m) => !m);
    results.hidden = !ok;
    wait.hidden = ok;
    if (!ok) return;

    const vendido = C * D;
    const porPessoa = vendido / A;
    const pararam = A - B;
    const semVenda = B - C;
    const taxa = C / B;
    const vendasMais = pararam * R * taxa;
    const mesMais = vendasMais * D;
    const anoMais = mesMais * 12;

    out.porPessoa.textContent = brl(porPessoa);
    out.pararam.textContent = pararam === 0
      ? 'ninguém parou'
      : inteiro.format(pararam) + ' ' + plural(pararam, 'pessoa parou', 'pessoas pararam');
    out.semVenda.textContent = semVenda === 0
      ? 'todo orçamento virou venda'
      : inteiro.format(semVenda) + ' ' + plural(semVenda, 'orçamento não virou venda', 'orçamentos não viraram venda');
    out.r.textContent = String(r10);
    out.mes.textContent = brl(mesMais);
    out.ano.textContent = brl(anoMais);
    const v = Math.round(vendasMais * 10) / 10;
    out.vendas.textContent = umaCasa.format(v) + ' ' + (v < 2 ? 'venda' : 'vendas');
  }

  Object.entries(inputs).forEach(([key, el]) => {
    el.addEventListener('input', () => { mask(el); touched.add(key); update(); });
    el.addEventListener('blur', () => { touched.add(key); update(); });
  });
  range.addEventListener('input', update);
  form.addEventListener('submit', (e) => e.preventDefault());

  // valores que o navegador restaurou ao voltar para a página
  Object.entries(inputs).forEach(([key, el]) => { if (el.value) { mask(el); touched.add(key); } });
  update();
})();
