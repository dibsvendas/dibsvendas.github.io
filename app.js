// ===== ESTADO E STORAGE =====
const STORAGE_KEY = 'dibs_vendas_v2';
const AI_KEY_STORAGE = 'dibs_gemini_api_key';

const defaultData = {
  sales: [],
  goals: { daily: 800, monthly: 22000 },
  deductionsByCycle: {}
};

let state = JSON.parse(localStorage.getItem(STORAGE_KEY)) || defaultData;
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ===== UTILITÁRIOS DE DATA E MOEDA =====
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

function todayISO() {
  const d = new Date();
  return d.toISOString().split('T')[0];
}

function getCycleFromDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  let year = y, month = m;
  if (d >= 26) {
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
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    renderAll();
  });
});

// ===== GESTOS DO PROFESSOR (A CADA 4s) =====
const gestures = ['👨‍🏫', '🙋‍♂️', '👉', '👏', '🤓'];
let gestureIdx = 0;
setInterval(() => {
  gestureIdx = (gestureIdx + 1) % gestures.length;
  document.getElementById('professorEmoji').textContent = gestures[gestureIdx];
}, 4000);

// ===== MODAL DE VENDA E METAS =====
const saleModal = document.getElementById('saleModal');
document.getElementById('openSaleModalBtn').onclick = () => {
  document.getElementById('saleModalTitle').textContent = 'Adicionar venda';
  document.getElementById('saleId').value = '';
  document.getElementById('saleAmount').value = '';
  document.getElementById('saleDate').value = todayISO();
  document.getElementById('saleDesc').value = '';
  saleModal.classList.remove('hidden');
};
document.getElementById('closeSaleModal').onclick = () => saleModal.classList.add('hidden');

document.getElementById('saleForm').onsubmit = (e) => {
  e.preventDefault();
  const id = document.getElementById('saleId').value;
  const amount = parseFloat(document.getElementById('saleAmount').value);
  const date = document.getElementById('saleDate').value;
  const description = document.getElementById('saleDesc').value.trim() || 'Venda na loja';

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

const goalsModal = document.getElementById('goalsModal');
document.getElementById('openGoalsModalBtn').onclick = () => {
  document.getElementById('dailyGoalInput').value = state.goals.daily;
  document.getElementById('monthlyGoalInput').value = state.goals.monthly;
  goalsModal.classList.remove('hidden');
};
document.getElementById('closeGoalsModal').onclick = () => goalsModal.classList.add('hidden');
document.getElementById('goalsForm').onsubmit = (e) => {
  e.preventDefault();
  state.goals.daily = parseFloat(document.getElementById('dailyGoalInput').value) || 0;
  state.goals.monthly = parseFloat(document.getElementById('monthlyGoalInput').value) || 0;
  saveState();
  goalsModal.classList.add('hidden');
  renderAll();
};

// ===== GRÁFICOS (CHART.JS) =====
let charts = {};
function drawChart(canvasId, config) {
  if (charts[canvasId]) charts[canvasId].destroy();
  const ctx = document.getElementById(canvasId);
  if (ctx) charts[canvasId] = new Chart(ctx, config);
}

// ===== ABA 1: VENDAS =====
function renderVendas() {
  const today = todayISO();
  document.getElementById('todayDateLabel').textContent = new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
  document.getElementById('gospelText').textContent = gospels[new Date().getDate() % gospels.length];

  const todaySum = state.sales.filter(s => s.date === today).reduce((a, b) => a + b.amount, 0);
  const curCycle = getCycleFromDate(today);
  const range = getCycleRange(curCycle.year, curCycle.month);
  const cycleSum = state.sales.filter(s => s.date >= range.start && s.date <= range.end).reduce((a, b) => a + b.amount, 0);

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
    const iso = d.toISOString().split('T')[0];
    return state.sales.filter(s => s.date === iso).reduce((a, b) => a + b.amount, 0);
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

document.getElementById('prevCalMonth').onclick = () => { calDate.setMonth(calDate.getMonth() - 1); renderHistorico(); };
document.getElementById('nextCalMonth').onclick = () => { calDate.setMonth(calDate.getMonth() + 1); renderHistorico(); };

document.getElementById('exportCsvBtn').onclick = () => {
  const rows = [['Data', 'Descricao', 'Valor']];
  state.sales.forEach(s => rows.push([s.date, `"${s.description}"`, s.amount.toFixed(2)]));
  const csv = rows.map(r => r.join(';')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `vendas_dibs_${todayISO()}.csv`;
  a.click();
};

function renderHistorico() {
  const year = calDate.getFullYear();
  const month = calDate.getMonth();
  document.getElementById('calendarMonthTitle').textContent = calDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const grid = document.getElementById('calendarGrid');
  grid.innerHTML = '';

  for (let i = 0; i < firstDay; i++) grid.innerHTML += '<div></div>';

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const total = state.sales.filter(s => s.date === iso).reduce((a, b) => a + b.amount, 0);
    const cell = document.createElement('div');
    cell.className = `cal-day ${iso === selectedDayISO ? 'selected' : ''}`;
    cell.innerHTML = `<div class="num">${d}</div><div class="val">${total > 0 ? 'R$' + Math.round(total) : ''}</div>`;
    cell.onclick = () => { selectedDayISO = iso; renderHistorico(); };
    grid.appendChild(cell);
  }

  document.getElementById('selectedDayTitle').textContent = `Lançamentos de ${selectedDayISO.split('-').reverse().join('/')}`;
  const list = document.getElementById('daySalesList');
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
  cycleSales.forEach(s => { byDay[s.date] = (byDay[s.date] || 0) + s.amount; });
  const days = Object.keys(byDay);
  const total = cycleSales.reduce((a, b) => a + b.amount, 0);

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
    const iso = d.toISOString().split('T')[0];
    return state.sales.filter(s => s.date === iso).reduce((a, b) => a + b.amount, 0);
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
  const prevTotal = state.sales.filter(s => s.date >= prevRange.start && s.date <= prevRange.end).reduce((a, b) => a + b.amount, 0);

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

document.getElementById('prevCycleBtn').onclick = () => { activeCycle = shiftCycle(activeCycle.year, activeCycle.month, -1); renderResumo(); };
document.getElementById('nextCycleBtn').onclick = () => { activeCycle = shiftCycle(activeCycle.year, activeCycle.month, 1); renderResumo(); };

function calcIRRF(gross) {
  if (gross <= 5000) return 0;
  return (gross - 5000) * 0.15;
}

function renderResumo() {
  const range = getCycleRange(activeCycle.year, activeCycle.month);
  document.getElementById('cycleLabel').textContent = range.label;

  const sales = state.sales.filter(s => s.date >= range.start && s.date <= range.end);
  const sold = sales.reduce((a, b) => a + b.amount, 0);
  const gross = sold * 0.05;

  const saved = state.deductionsByCycle[activeCycle.key] || { advances: 0, vt: 159.12 };
  const advInput = document.getElementById('inputAdvances');
  const vtInput = document.getElementById('inputVT');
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
  sales.forEach(s => { byDay[s.date] = (byDay[s.date] || 0) + s.amount; });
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
  { q: "Quando o cliente chega c
