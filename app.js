// ===== ESTADO E STORAGE SEGURO =====
const STORAGE_KEY = 'dibs_vendas_v2';
const AI_KEY_STORAGE = 'dibs_gemini_api_key';

const defaultData = {
  sales: [],
  goals: { daily: 800, monthly: 22000 },
  deductionsByCycle: {}
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(defaultData));
    const parsed = JSON.parse(raw);
    return {
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      goals: {
        daily: Number(parsed?.goals?.daily) || 800,
        monthly: Number(parsed?.goals?.monthly) || 22000
      },
      deductionsByCycle: parsed?.deductionsByCycle && typeof parsed.deductionsByCycle === 'object'
        ? parsed.deductionsByCycle
        : {}
    };
  } catch (e) {
    return JSON.parse(JSON.stringify(defaultData));
  }
}

let state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {}
}

// ===== UTILITÁRIOS DE DATA E MOEDA =====
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function todayISO() {
  const d = new Date();
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().split('T')[0];
}

function getCycleFromDate(dateStr) {
  const [y, m, d] = String(dateStr || todayISO()).split('-').map(Number);
  let year = y || 2026, month = m || 12;
  if ((d || 1) >= 26) {
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
  return { year, month, key: `${year}-${String(month).padStart(2, '0')}` };
}

function getCycleRange(year, month) {
  let prevM = month - 1, prevY = year;
  if (prevM < 1) { prevM = 12; prevY -= 1; }
  const start = `${prevY}-${String(prevM).padStart(2, '0')}-26`;
  const end = `${year}-${String(month).padStart(2, '0')}-25`;
  return { start, end, label: `26/${String(prevM).padStart(2, '0')} a 25/${String(month).padStart(2, '0')}/${year}` };
}

function shiftCycle(year, month, delta) {
  let m = month + delta, y = year;
  while (m > 12) { m -= 12; y += 1; }
  while (m < 1) { m += 12; y -= 1; }
  return { year: y, month: m, key: `${y}-${String(m).padStart(2, '0')}` };
}

// ===== EVANGELHO DO DIA =====
const gospels = [
  "“Tudo o que fizerem, façam de todo o coração, como para o Senhor.” (Colossenses 3:23)",
  "“O Senhor abençoará o trabalho das suas mãos.” (Deuteronômio 28:12)",
  "“Quem é fiel no pouco, também é fiel no muito.” (Lucas 16:10)",
  "“Entregue o seu caminho ao Senhor; confie nele, e ele agirá.” (Salmos 37:5)",
  "“Alegrem-se na esperança, sejam pacientes na tribulação, perseverem na oração.” (Romanos 12:12)"
];

// ===== NAVEGAÇÃO ENTRE ABAS =====
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    const target = document.getElementById(`tab-${btn.dataset.tab}`);
    if (target) target.classList.add('active');
    renderAll();
  });
});

// ===== GESTOS DO PROFESSOR (A CADA 4s) =====
const gestures = ['👨‍🏫', '🙋‍♂️', '👉', '👏', '🤓'];
let gestureIdx = 0;
setInterval(() => {
  const el = document.getElementById('professorEmoji');
  if (!el) return;
  gestureIdx = (gestureIdx + 1) % gestures.length;
  el.textContent = gestures[gestureIdx];
}, 4000);

// ===== MODAL DE VENDA E METAS =====
const saleModal = document.getElementById('saleModal');
const openSaleBtn = document.getElementById('openSaleModalBtn');
if (openSaleBtn && saleModal) {
  openSaleBtn.onclick = () => {
    document.getElementById('saleModalTitle').textContent = 'Adicionar venda';
    document.getElementById('saleId').value = '';
    document.getElementById('saleAmount').value = '';
    document.getElementById('saleDate').value = todayISO();
    document.getElementById('saleDesc').value = '';
    saleModal.classList.remove('hidden');
  };
}
const closeSaleBtn = document.getElementById('closeSaleModal');
if (closeSaleBtn && saleModal) {
  closeSaleBtn.onclick = () => saleModal.classList.add('hidden');
}

const saleForm = document.getElementById('saleForm');
if (saleForm) {
  saleForm.onsubmit = (e) => {
    e.preventDefault();
    const id = document.getElementById('saleId').value;
    const amount = parseFloat(document.getElementById('saleAmount').value);
    const date = document.getElementById('saleDate').value;
    const description = document.getElementById('saleDesc').value.trim() || 'Venda na loja';

    if (isNaN(amount) || amount <= 0 || !date) return;

    if (id) {
      const idx = state.sales.findIndex(s => s.id === id);
      if (idx > -1) state.sales[idx] = { id, amount, date, description };
    } else {
      state.sales.push({ id: String(Date.now()), amount, date, description });
    }
    saveState();
    saleModal.classList.add('hidden');
    renderAll();
  };
}

const goalsModal = document.getElementById('goalsModal');
const openGoalsBtn = document.getElementById('openGoalsModalBtn');
if (openGoalsBtn && goalsModal) {
  openGoalsBtn.onclick = () => {
    document.getElementById('dailyGoalInput').value = state.goals.daily;
    document.getElementById('monthlyGoalInput').value = state.goals.monthly;
    goalsModal.classList.remove('hidden');
  };
}
const closeGoalsBtn = document.getElementById('closeGoalsModal');
if (closeGoalsBtn && goalsModal) {
  closeGoalsBtn.onclick = () => goalsModal.classList.add('hidden');
}

const goalsForm = document.getElementById('goalsForm');
if (goalsForm) {
  goalsForm.onsubmit = (e) => {
    e.preventDefault();
    state.goals.daily = parseFloat(document.getElementById('dailyGoalInput').value) || 0;
    state.goals.monthly = parseFloat(document.getElementById('monthlyGoalInput').value) || 0;
    saveState();
    goalsModal.classList.add('hidden');
    renderAll();
  };
}

// ===== GRÁFICOS (CHART.JS COM PROTEÇÃO) =====
let charts = {};
function drawChart(canvasId, config) {
  if (typeof Chart === 'undefined') return;
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;
  if (charts[canvasId]) {
    try { charts[canvasId].destroy(); } catch (e) {}
  }
  try {
    charts[canvasId] = new Chart(ctx, config);
  } catch (e) {}
}

// ===== ABA 1: VENDAS =====
function renderVendas() {
  const today = todayISO();
  const dateLabel = document.getElementById('todayDateLabel');
  if (dateLabel) {
    dateLabel.textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
  }
  const gospelEl = document.getElementById('gospelText');
  if (gospelEl) {
    gospelEl.textContent = gospels[new Date().getDate() % gospels.length];
  }

  const todaySum = state.sales.filter(s => s.date === today).reduce((a, b) => a + (Number(b.amount) || 0), 0);
  const curCycle = getCycleFromDate(today);
  const range = getCycleRange(curCycle.year, curCycle.month);
  const cycleSum = state.sales
    .filter(s => s.date >= range.start && s.date <= range.end)
    .reduce((a, b) => a + (Number(b.amount) || 0), 0);

  document.getElementById('todayTotal').textContent = brl(todaySum);
  document.getElementById('cycleTotal').textContent = brl(cycleSum);
  document.getElementById('dailyGoalText').textContent = `Meta: ${brl(state.goals.daily)}`;
  document.getElementById('monthlyGoalText').textContent = `Meta: ${brl(state.goals.monthly)}`;

  document.getElementById('dailyProgressBar').style.width = `${Math.min(100, (todaySum / (state.goals.daily || 1)) * 100)}%`;
  document.getElementById('monthlyProgressBar').style.width = `${Math.min(100, (cycleSum / (state.goals.monthly || 1)) * 100)}%`;

  const now = new Date();
  const dayOfWeek = (now.getDay() + 6) % 7;
  const monday = new Date(now);
  monday.setDate(now.getDate() - dayOfWeek);

  const labels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const values = labels.map((_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const offsetMs = d.getTimezoneOffset() * 60000;
    const iso = new Date(d.getTime() - offsetMs).toISOString().split('T')[0];
    return state.sales.filter(s => s.date === iso).reduce((a, b) => a + (Number(b.amount) || 0), 0);
  });

  drawChart('weeklyChart', {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Vendas (R$)', data: values, backgroundColor: '#16a34a', borderRadius: 6 }] },
    options: { plugins: { legend: { display: false } } }
  });
}

// ===== ABA 2: HISTÓRICO =====
let calDate = new Date();
let selectedDayISO = todayISO();

const prevCalBtn = document.getElementById('prevCalMonth');
const nextCalBtn = document.getElementById('nextCalMonth');
if (prevCalBtn) prevCalBtn.onclick = () => { calDate.setMonth(calDate.getMonth() - 1); renderHistorico(); };
if (nextCalBtn) nextCalBtn.onclick = () => { calDate.setMonth(calDate.getMonth() + 1); renderHistorico(); };

const exportCsvBtn = document.getElementById('exportCsvBtn');
if (exportCsvBtn) {
  exportCsvBtn.onclick = () => {
    const rows = [['Data', 'Descricao', 'Valor']];
    state.sales.forEach(s => rows.push([s.date, `"${String(s.description || '').replace(/"/g, '""')}"`, (Number(s.amount) || 0).toFixed(2)]));
    const csv = rows.map(r => r.join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `vendas_dibs_${todayISO()}.csv`;
    a.click();
  };
}

function renderHistorico() {
  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  const titleEl = document.getElementById('calendarMonthTitle');
  if (titleEl) {
    titleEl.textContent = calDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  }

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = document.getElementById('calendarGrid');
  if (!grid) return;
  grid.innerHTML = '';

  for (let i = 0; i < firstDay; i++) grid.innerHTML += '<div></div>';

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const total = state.sales.filter(s => s.date === iso).reduce((a, b) => a + (Number(b.amount) || 0), 0);
    const cell = document.createElement('div');
    cell.className = `cal-day ${iso === selectedDayISO ? 'selected' : ''}`;
    cell.innerHTML = `<div class="num">${d}</div><div class="val">${total > 0 ? 'R$' + Math.round(total) : ''}</div>`;
    cell.onclick = () => { selectedDayISO = iso; renderHistorico(); };
    grid.appendChild(cell);
  }

  const dayTitle = document.getElementById('selectedDayTitle');
  if (dayTitle) {
    dayTitle.textContent = `Lançamentos de ${selectedDayISO.split('-').reverse().join('/')}`;
  }

  const list = document.getElementById('daySalesList');
  if (!list) return;
  const daySales = state.sales.filter(s => s.date === selectedDayISO);

  if (!daySales.length) {
    list.innerHTML = '<p class="muted small">Nenhuma venda registrada neste dia.</p>';
    return;
  }

  list.innerHTML = '';
  daySales.forEach(sale => {
    const item = document.createElement('div');
    item.className = 'sale-item';
    item.innerHTML = `
      <div><strong>${brl(sale.amount)}</strong><div class="muted small">${sale.description}</div></div>
      <div class="sale-actions">
        <button class="btn btn-sm btn-outline" onclick="editSale('${sale.id}')">✏️</button>
        <button class="btn btn-sm btn-outline" onclick="deleteSale('${sale.id}')">🗑️</button>
      </div>
    `;
    list.appendChild(item);
  });
}

window.editSale = (id) => {
  const s = state.sales.find(x => x.id === id);
  if (!s) return;
  document.getElementById('saleModalTitle').textContent = 'Editar venda';
  document.getElementById('saleId').value = s.id;
  document.getElementById('saleAmount').value = s.amount;
  document.getElementById('saleDate').value = s.date;
  document.getElementById('saleDesc').value = s.description;
  saleModal.classList.remove('hidden');
};

window.deleteSale = (id) => {
  state.sales = state.sales.filter(x => x.id !== id);
  saveState();
  renderAll();
};

// ===== ABA 3: GRÁFICOS =====
function renderGraficos() {
  const cur = getCycleFromDate(todayISO());
  const range = getCycleRange(cur.year, cur.month);
  const cycleSales = state.sales.filter(s => s.date >= range.start && s.date <= range.end);

  const byDay = {};
  cycleSales.forEach(s => { byDay[s.date] = (byDay[s.date] || 0) + (Number(s.amount) || 0); });
  const days = Object.keys(byDay);
  const total = cycleSales.reduce((a, b) => a + (Number(b.amount) || 0), 0);

  document.getElementById('avgDayMonth').textContent = brl(days.length ? total / days.length : 0);

  let bestVal = 0, bestDate = '—';
  days.forEach(d => {
    if (byDay[d] > bestVal) { bestVal = byDay[d]; bestDate = d.split('-').reverse().join('/'); }
  });
  document.getElementById('bestDayMonth').textContent = brl(bestVal);
  document.getElementById('bestDayDate').textContent = bestDate;

  const now = new Date();
  const dow = (now.getDay() + 6) % 7;
  const monCur = new Date(now); monCur.setDate(now.getDate() - dow);
  const monPrev = new Date(monCur); monPrev.setDate(monCur.getDate() - 7);

  const labels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const getWeekArr = (startMon) => labels.map((_, i) => {
    const d = new Date(startMon); d.setDate(startMon.getDate() + i);
    const offsetMs = d.getTimezoneOffset() * 60000;
    const iso = new Date(d.getTime() - offsetMs).toISOString().split('T')[0];
    return state.sales.filter(s => s.date === iso).reduce((a, b) => a + (Number(b.amount) || 0), 0);
  });

  drawChart('weekCompareChart', {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Semana Anterior', data: getWeekArr(monPrev), backgroundColor: '#94a3b8' },
        { label: 'Semana Atual', data: getWeekArr(monCur), backgroundColor: '#2563eb' }
      ]
    }
  });

  const prevC = shiftCycle(cur.year, cur.month, -1);
  const prevRange = getCycleRange(prevC.year, prevC.month);
  const prevTotal = state.sales.filter(s => s.date >= prevRange.start && s.date <= prevRange.end).reduce((a, b) => a + (Number(b.amount) || 0), 0);

  drawChart('monthCompareChart', {
    type: 'bar',
    data: {
      labels: ['Ciclo Anterior', 'Ciclo Atual'],
      datasets: [{ label: 'Total Vendido (R$)', data: [prevTotal, total], backgroundColor: ['#94a3b8', '#16a34a'] }]
    },
    options: { plugins: { legend: { display: false } } }
  });
}

// ===== ABA 4: RESUMO E FOLHA =====
let activeCycle = getCycleFromDate(todayISO());

const prevCycleBtn = document.getElementById('prevCycleBtn');
const nextCycleBtn = document.getElementById('nextCycleBtn');
if (prevCycleBtn) prevCycleBtn.onclick = () => { activeCycle = shiftCycle(activeCycle.year, activeCycle.month, -1); renderResumo(); };
if (nextCycleBtn) nextCycleBtn.onclick = () => { activeCycle = shiftCycle(activeCycle.year, activeCycle.month, 1); renderResumo(); };

function calcIRRF(gross) {
  if (gross <= 5000) return 0;
  return (gross - 5000) * 0.15;
}

function renderResumo() {
  const range = getCycleRange(activeCycle.year, activeCycle.month);
  const labelEl = document.getElementById('cycleLabel');
  if (labelEl) labelEl.textContent = range.label;

  const sales = state.sales.filter(s => s.date >= range.start && s.date <= range.end);
  const sold = sales.reduce((a, b) => a + (Number(b.amount) || 0), 0);
  const gross = sold * 0.05;

  const saved = state.deductionsByCycle[activeCycle.key] || { advances: 0, vt: 159.12 };
  const advInput = document.getElementById('inputAdvances');
  const vtInput = document.getElementById('inputVT');
  if (!advInput || !vtInput) return;

  advInput.value = saved.advances || '';
  vtInput.value = saved.vt;

  const updatePayroll = () => {
    const advances = parseFloat(advInput.value) || 0;
    const vt = parseFloat(vtInput.value) || 0;
    state.deductionsByCycle[activeCycle.key] = { advances, vt };
    saveState();

    const inss = gross * 0.09;
    const irrf = calcIRRF(gross);
    const net = gross - inss - irrf - vt - advances;

    document.getElementById('summarySold').textContent = brl(sold);
    document.getElementById('summaryCommission').textContent = brl(gross);
    document.getElementById('calcGross').textContent = brl(gross);
    document.getElementById('calcInss').textContent = brl(inss);
    document.getElementById('calcIrrf').textContent = brl(irrf);
    document.getElementById('calcVt').textContent = brl(vt);
    document.getElementById('calcAdv').textContent = brl(advances);
    document.getElementById('calcNet').textContent = brl(net);
  };

  advInput.oninput = updatePayroll;
  vtInput.oninput = updatePayroll;
  updatePayroll();

  const byDay = {};
  sales.forEach(s => { byDay[s.date] = (byDay[s.date] || 0) + (Number(s.amount) || 0); });
  const days = Object.keys(byDay).sort();
  const best = days.reduce((max, d) => Math.max(max, byDay[d]), 0);

  document.getElementById('summaryAvg').textContent = brl(days.length ? sold / days.length : 0);
  document.getElementById('summaryBest').textContent = brl(best);

  drawChart('cycleDailyChart', {
    type: 'line',
    data: {
      labels: days.map(d => d.slice(8, 10) + '/' + d.slice(5, 7)),
      datasets: [{ label: 'Vendas (R$)', data: days.map(d => byDay[d]), borderColor: '#16a34a', tension: 0.25 }]
    },
    options: { plugins: { legend: { display: false } } }
  });
}

// ===== QUIZ DO PROFESSOR (20 PERGUNTAS + MODO IA COM FALLBACK) =====
const questionBank = [
  { q: "Qual a melhor abordagem inicial ao cliente que entra na loja de calçados?", opts: ["Quanto quer gastar?", "Boas-vindas com sorriso e pergunta aberta", "Ficar em silêncio no balcão"], ans: 1, tip: "Uma recepção acolhedora com pergunta aberta quebra a resistência inicial e abre espaço para descobrir o que o cliente busca." },
  { q: "Ao mostrar um tênis de corrida, o que gera mais valor?", opts: ["Falar só o preço", "Destacar amortecimento, pisada e conforto", "Dizer que está encalhado"], ans: 1, tip: "Quando o cliente entende o benefício técnico no uso real, o preço deixa de ser o único critério de decisão." },
  { q: "Qual o prazo legal de garantia para produtos duráveis (calçados/roupas) no CDC?", opts: ["7 dias", "30 dias", "90 dias"], ans: 2, tip: "Pelo Código de Defesa do Consumidor (art. 26), bens duráveis como calçados têm 90 dias de garantia legal." },
  { q: "O que é venda adicional (cross-selling) na loja?", opts: ["Oferecer meias ou palmilha junto com o tênis", "Dar desconto sem pedir", "Trocar produto com defeito"], ans: 0, tip: "Itens complementares aumentam o ticket médio e melhoram a experiência do cliente com o calçado novo." },
  { q: "Na vitrine, onde devem ficar os lançamentos de maior destaque?", opts: ["No chão", "Na altura dos olhos", "Atrás do caixa"], ans: 1, tip: "A zona na altura dos olhos atrai primeiro o olhar de quem passa na frente da loja." },
  { q: "O cliente diz: 'Está caro'. Qual a postura mais profissional?", opts: ["Discutir ou baixar o preço na hora", "Valorizar benefício, durabilidade ou parcelamento", "Virar as costas e sair"], ans: 1, tip: "Antes de falar em desconto, reforce o custo-benefício, o conforto e as condições de pagamento." },
  { q: "Ao entregar o calçado para o cliente experimentar, o que é essencial?", opts: ["Deixar o cadarço embolado", "Trazer a numeração certa e o pé direito/esquerdo", "Entregar só um pé primeiro"], ans: 1, tip: "Entregar o par pronto para calçar agiliza a prova e aumenta a chance de fechamento." },
  { q: "Qual pergunta ajuda a descobrir o calçado ideal para o dia a dia?", opts: ["Você trabalha em pé ou caminha muito?", "Você tem dinheiro hoje?", "Por que não comprou ontem?"], ans: 0, tip: "Entender a rotina do cliente permite indicar o solado e o amortecimento mais adequados." },
  { q: "O que significa 'up-selling' no atendimento?", opts: ["Sugerir uma opção superior com mais conforto ou durabilidade", "Vender produto vencido", "Cobrar taxa extra escondida"], ans: 0, tip: "No up-selling você mostra um modelo de categoria acima explicando os ganhos reais para o cliente." },
  { q: "Como conferir se o tamanho do calçado ficou bom no pé?", opts: ["Olhar só por cima", "Pedir para andar na loja e checar folga na ponta", "Apenas perguntar se cabe"], ans: 1, tip: "Caminhar pela loja revela se há atrito no calcanhar ou aperto nos dedos durante o movimento." },
  { q: "Quando o cliente está indeciso entre duas cores, o que fazer?", opts: ["Apressar a decisão", "Reforçar qual combina mais com o uso dele", "Dizer que tanto faz"], ans: 1, tip: "Ajudar o cliente a visualizar o uso no dia a dia reduz a dúvida e acelera a escolha." },
  { q: "Qual atitude ajuda a manter a loja pronta para vender o dia todo?", opts: ["Deixar caixas espalhadas no corredor", "Repor numeração e organizar gôndolas/vitrine", "Esperar fechar para arrumar tudo"], ans: 1, tip: "Salão organizado evita perda de vendas por demora na busca de grade ou visual bagunçado." },
  { q: "Se o cliente pede um número que acabou no estoque, qual a boa prática?", opts: ["Dizer 'não tem' de forma seca", "Oferecer alternativa parecida ou verificar outra grade", "Mandar procurar em outra loja"], ans: 1, tip: "Nunca encerre o atendimento com um 'não' seco; sempre apresente uma opção equivalente." },
  { q: "Ao falar com o cliente, o que transmite mais confiança?", opts: ["Conhecer o produto e ouvir com atenção", "Falar rápido sem olhar", "Usar gírias excessivas e celular na mão"], ans: 0, tip: "Escuta ativa e domínio sobre materiais e numeração geram autoridade imediata no balcão." },
  { q: "Qual é uma boa forma de fechar a venda ao final do atendimento?", opts: ["Posso separar este para o caixa ou levar mais algum par?", "Você vai querer mesmo?", "Deixa pra lá se não quiser"], ans: 0, tip: "O fechamento assumido conduz naturalmente para o caixa e ainda abre porta para um segundo par." },
  { q: "Por que é importante orientar sobre limpeza e conservação do calçado?", opts: ["Para aumentar a vida útil e a satisfação do cliente", "Para cobrar mais caro depois", "Não faz diferença"], ans: 0, tip: "Cuidados simples evitam trocas desnecessárias por mau uso e fidelizam o cliente." },
  { q: "Quando o cliente chega com pressa no horário de pico, o que fazer?", opts: ["Atender devagar como em dia calmo", "Ser ágil, objetivo e focado no que ele precisa", "Ignorar até sobrar tempo"], ans: 1, tip: "Adaptar o ritmo ao tempo do cliente mostra respeito e garante conversão rápida." },
  { q: "O que fazer se um cliente reclamar de desconforto após comprar?", opts: ["Culpar o cliente pelo uso", "Ouvir com respeito e orientar conforme a política da loja", "Desligar ou encerrar a conversa"], ans: 1, tip: "Um pós-venda bem conduzido transforma uma reclamação em confiança na loja." },
  { q: "Qual dica ajuda a aumentar o ticket médio sem forçar?", opts: ["Combinar bota/tênis com meia, cadarço ou limpa-tênis", "Empurrar item que o cliente não pediu", "Esconder opções mais baratas"], ans: 0, tip: "Ofertas úteis ligadas ao calçado escolhido são percebidas como cuidado, não pressão." },
  { q: "Qual é o principal objetivo de um bom atendimento no varejo?", opts: ["Apenas empurrar mercadoria", "Resolver a necessidade do cliente e fidelizar", "Terminar o turno mais rápido"], ans: 1, tip: "Cliente satisfeito volta a comprar e indica a loja para outras pessoas." }
];

let quizErrors = 0, quizCount = 0, quizDeck = [];
let quizMode = 'local';
let askedAiHistory = [];

function getSavedAiKey() {
  try {
    return (localStorage.getItem(AI_KEY_STORAGE) || '').trim();
  } catch (e) {
    return '';
  }
}

function updateAiUiState() {
  const key = getSavedAiKey();
  const statusEl = document.getElementById('aiKeyStatus');
  const inputEl = document.getElementById('geminiKeyInput');
  if (statusEl && inputEl) {
    if (key) {
      statusEl.textContent = `✅ Chave salva (${key.slice(0, 6)}...)`;
      inputEl.value = key;
    } else {
      statusEl.textContent = 'Nenhuma chave salva';
      inputEl.value = '';
    }
  }
  const localBtn = document.getElementById('modeLocalBtn');
  const aiBtn = document.getElementById('modeAiBtn');
  if (localBtn) localBtn.classList.toggle('active', quizMode === 'local');
  if (aiBtn) aiBtn.classList.toggle('active', quizMode === 'ai');
}

function shuffleQuestions() {
  quizDeck = [...questionBank].sort(() => Math.random() - 0.5);
}

async function fetchAIQuestion(apiKey) {
  const today = todayISO();
  const todaySum = state.sales.filter(s => s.date === today).reduce((a, b) => a + (Number(b.amount) || 0), 0);
  const dailyGoal = state.goals.daily || 800;
  const pct = Math.round((todaySum / dailyGoal) * 100);

  let focusTopic = "atendimento consultivo, abordagem e fechamento de venda";
  if (pct < 50) {
    focusTopic = "abordagem inicial, contorno de objeções de preço e fechamento rápido de vendas";
  } else if (pct < 100) {
    focusTopic = "venda adicional (cross-selling com meias/palmilhas) e aumento de ticket médio para bater a meta";
  } else {
    focusTopic = "fidelização de clientes, pós-venda e up-selling para superar ainda mais a meta";
  }

  const avoidList = askedAiHistory.slice(-8).join(' | ');
  const prompt = `Você é um treinador especialista em vendas de loja de calçados e moda no Brasil.
Crie 1 pergunta prática e inédita focada em: ${focusTopic}.
${avoidList ? `NÃO repita nem pareça com estas perguntas já feitas: ${avoidList}` : ''}
Responda APENAS em JSON válido neste formato exato:
{
  "q": "Texto claro da pergunta",
  "opts": ["Alternativa A", "Alternativa B", "Alternativa C"],
  "ans": 0,
  "tip": "Explicação prática do Professor em até 2 frases curtas"
}`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.9
      }
    })
  });

  if (!res.ok) throw new Error(`Erro HTTP ${res.status}`);
  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  const parsed = JSON.parse(rawText);

  if (!parsed || !parsed.q || !Array.isArray(parsed.opts) || parsed.opts.length < 3 || typeof parsed.ans !== 'number') {
    throw new Error('JSON inválido da IA');
  }
  return parsed;
}

const toggleAiBtn = document.getElementById('toggleAiConfigBtn');
if (toggleAiBtn) {
  toggleAiBtn.onclick = () => {
    const box = document.getElementById('aiConfigBox');
    if (box) box.classList.toggle('hidden');
    updateAiUiState();
  };
}

const saveAiBtn = document.getElementById('saveAiKeyBtn');
if (saveAiBtn) {
  saveAiBtn.onclick = () => {
    const val = document.getElementById('geminiKeyInput').value.trim();
    if (!val) return;
    try { localStorage.setItem(AI_KEY_STORAGE, val); } catch (e) {}
    quizMode = 'ai';
    updateAiUiState();
    document.getElementById('aiConfigBox').classList.add('hidden');
    startNewQuizRound();
  };
}

const clearAiBtn = document.getElementById('clearAiKeyBtn');
if (clearAiBtn) {
  clearAiBtn.onclick = () => {
    try { localStorage.removeItem(AI_KEY_STORAGE); } catch (e) {}
    quizMode = 'local';
    updateAiUiState();
    startNewQuizRound();
  };
}

const modeLocalBtn = document.getElementById('modeLocalBtn');
if (modeLocalBtn) {
  modeLocalBtn.onclick = () => {
    quizMode = 'local';
    updateAiUiState();
    startNewQuizRound();
  };
}

const modeAiBtn = document.getElementById('modeAiBtn');
if (modeAiBtn) {
  modeAiBtn.onclick = () => {
    const key = getSavedAiKey();
    if (!key) {
      document.getElementById('aiConfigBox').classList.remove('hidden');
      document.getElementById('aiKeyStatus').textContent = '⚠️ Cole sua chave API acima para ativar o Modo IA';
      return;
    }
    quizMode = 'ai';
    updateAiUiState();
    startNewQuizRound();
  };
}

function startNewQuizRound() {
  quizErrors = 0;
  quizCount = 0;
  askedAiHistory = [];
  shuffleQuestions();
  nextQuestion();
}

const profBtn = document.getElementById('professorBtn');
if (profBtn) {
  profBtn.onclick = () => {
    if (getSavedAiKey()) quizMode = 'ai';
    updateAiUiState();
    document.getElementById('quizModal').classList.remove('hidden');
    startNewQuizRound();
  };
}

const closeQuizBtn = document.getElementById('closeQuizModal');
if (closeQuizBtn) {
  closeQuizBtn.onclick = () => document.getElementById('quizModal').classList.add('hidden');
}

async function nextQuestion() {
  const statusEl = document.getElementById('quizStatus');
  const badgeEl = document.getElementById('quizBadge');
  const qEl = document.getElementById('quizQuestion');
  const optsDiv = document.getElementById('quizOptions');
  const fbEl = document.getElementById('quizFeedback');
  const tipEl = document.getElementById('quizTip');

  if (!statusEl || !qEl || !optsDiv) return;

  if (fbEl) fbEl.textContent = '';
  if (tipEl) {
    tipEl.classList.add('hidden');
    tipEl.textContent = '';
  }

  if (quizErrors >= 5) {
    statusEl.textContent = `Pergunta ${quizCount}/20 • Erros: ${quizErrors}/5`;
    if (badgeEl) badgeEl.textContent = '';
    qEl.textContent = "😢 Não foi dessa vez! Você atingiu 5 erros.";
    optsDiv.innerHTML = '<button class="btn btn-green" onclick="startNewQuizRound()">Tentar novamente</button>';
    return;
  }
  if (quizCount >= 20) {
    statusEl.textContent = `Concluído: 20/20 • Erros: ${quizErrors}/5`;
    if (badgeEl) badgeEl.textContent = '';
    qEl.textContent = "🎉 Parabéns! Você concluiu as 20 perguntas!";
    optsDiv.innerHTML = '<button class="btn btn-green" onclick="startNewQuizRound()">Nova rodada</button>';
    return;
  }

  statusEl.textContent = `Pergunta ${quizCount + 1}/20 • Erros: ${quizErrors}/5`;
  let item = null;
  let sourceLabel = '📚 Banco Offline';

  if (quizMode === 'ai' && getSavedAiKey()) {
    if (badgeEl) badgeEl.textContent = '✨ Professor IA preparando pergunta...';
    qEl.textContent = 'Analisando suas metas e gerando desafio inédito...';
    optsDiv.innerHTML = '';
    try {
      item = await fetchAIQuestion(getSavedAiKey());
      askedAiHistory.push(item.q);
      sourceLabel = '✨ Gerada por IA (baseada na sua meta)';
    } catch (err) {
      if (!quizDeck.length) shuffleQuestions();
      item = quizDeck.pop();
      sourceLabel = '📚 Offline (fallback automático)';
    }
  } else {
    if (!quizDeck.length) shuffleQuestions();
    item = quizDeck.pop();
  }

  if (badgeEl) badgeEl.textContent = sourceLabel;
  qEl.textContent = item.q;
  optsDiv.innerHTML = '';

  item.opts.forEach((opt, i) => {
    const b = document.createElement('button');
    b.className = 'quiz-opt-btn';
    b.textContent = opt;
    let answered = false;
    b.onclick = () => {
      if (answered) return;
      answered = true;
      quizCount++;
      if (fbEl) {
        if (i === item.ans) {
          fbEl.textContent = '👏🎆 Acertou!';
        } else {
          quizErrors++;
          fbEl.textContent = `❌ Incorreta! Certa: ${item.opts[item.ans]}`;
        }
      }
      if (item.tip && tipEl) {
        tipEl.textContent = `👨‍🏫 Dica do Professor: ${item.tip}`;
        tipEl.classList.remove('hidden');
      }
      setTimeout(nextQuestion, 2400);
    };
    optsDiv.appendChild(b);
  });
}

function renderAll() {
  try { renderVendas(); } catch (e) {}
  try { renderHistorico(); } catch (e) {}
  try { renderGraficos(); } catch (e) {}
  try { renderResumo(); } catch (e) {}
}

document.addEventListener('DOMContentLoaded', renderAll);
renderAll();
