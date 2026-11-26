const cases = [
  { name: 'Acceso habitual', evidence: 'Horario laboral, dispositivo conocido e IP corporativa.', prior: 5, suspicious: 20, legitimate: 70, detail: 'Señales consistentes con el patrón normal.' },
  { name: 'Varios intentos fallidos', evidence: 'Cinco intentos fallidos antes de un inicio de sesión exitoso.', prior: 5, suspicious: 80, legitimate: 10, detail: 'Caso recomendado para la exposición.' },
  { name: 'Dispositivo nuevo', evidence: 'Inicio de sesión desde un dispositivo no visto previamente.', prior: 12, suspicious: 65, legitimate: 18, detail: 'Una señal que requiere contexto adicional.' },
];
let chart;
const $ = (id) => document.getElementById(id);

function renderCases() {
  $('caseCards').innerHTML = cases.map((item, index) => `<button type="button" class="case-card ${index === 0 ? 'selected' : ''}" data-index="${index}"><span>CASO ${index + 1}</span><strong>${item.name}</strong><small>${item.detail}</small></button>`).join('');
  document.querySelectorAll('.case-card').forEach((card) => card.addEventListener('click', () => selectCase(Number(card.dataset.index))));
}

function selectCase(index) {
  const item = cases[index];
  $('caseName').value = item.name;
  $('evidence').value = item.evidence;
  $('prior').value = item.prior;
  $('likelihoodSuspicious').value = item.suspicious;
  $('likelihoodLegitimate').value = item.legitimate;
  document.querySelectorAll('.case-card').forEach((card, i) => card.classList.toggle('selected', i === index));
  $('formMessage').textContent = '';
}

function format(value) { return Number(value).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

function showResult(analysis) {
  const badge = analysis.risk.toLowerCase();
  const recommendation = analysis.risk === 'Alto' ? 'Revisar el acceso antes de permitir acciones sensibles.' : analysis.risk === 'Moderado' ? 'Solicitar una verificación adicional antes de continuar.' : 'Mantener el registro bajo observación preventiva.';
  $('resultPanel').className = 'result-panel';
  $('resultPanel').innerHTML = `<p class="overline">EVALUACIÓN POSTERIOR</p><h2>${format(analysis.result)}%</h2><span class="risk ${badge}">Riesgo ${analysis.risk}</span>
    <div class="math"><strong>Resultado explicable</strong><p>${recommendation}</p><p>P(S|E) = P(E|S) × P(S) / P(E)</p><hr><p>P(E) = (${format(analysis.likelihood_suspicious)}% × ${format(analysis.prior)}%) + (${format(analysis.likelihood_legitimate)}% × ${format(100 - analysis.prior)}%) = <b>${format(analysis.total_evidence)}%</b></p><p>P(S|E) = (${format(analysis.likelihood_suspicious)}% × ${format(analysis.prior)}%) / ${format(analysis.total_evidence)}% = <b>${format(analysis.result)}%</b></p></div><p class="thresholds">Umbrales simulados · Bajo: &lt;20% · Moderado: 20–&lt;50% · Alto: ≥50%.</p>`;
}

function updateHistory(history) {
  const body = $('historyBody');
  body.innerHTML = history.length ? history.map((row) => `<tr><td>${row.created_at}</td><td>${escapeHtml(row.case_name)}</td><td>${format(row.result)}%</td><td><span class="risk ${row.risk_level.toLowerCase()}">${row.risk_level}</span></td></tr>`).join('') : '<tr><td colspan="4" class="muted">Aún no hay análisis guardados.</td></tr>';
  const counts = { Bajo: 0, Moderado: 0, Alto: 0 };
  history.forEach((row) => { if (counts[row.risk_level] !== undefined) counts[row.risk_level]++; });
  if (chart) chart.destroy();
  chart = new Chart($('riskChart'), { type: 'doughnut', data: { labels: Object.keys(counts), datasets: [{ data: Object.values(counts), backgroundColor: ['#38bdf8', '#fbbf24', '#fb7185'], borderWidth: 0 }] }, options: { plugins: { legend: { position: 'bottom' } }, cutout: '64%' } });
}

function escapeHtml(text) { const node = document.createElement('span'); node.textContent = text; return node.innerHTML; }

async function loadHistory() {
  try {
    const response = await fetch('/api/history'); const data = await response.json();
    if (!data.ok) throw new Error(data.message);
    updateHistory(data.history); $('dbStatus').textContent = 'Historial conectado a MySQL.'; $('dbStatus').className = 'db-status success';
  } catch (error) { $('dbStatus').textContent = error.message || 'No se pudo conectar con MySQL.'; $('dbStatus').className = 'db-status error'; updateHistory([]); }
}

$('analysisForm').addEventListener('submit', async (event) => {
  event.preventDefault(); const message = $('formMessage'); message.textContent = 'Calculando…'; message.className = 'message';
  const payload = Object.fromEntries(new FormData(event.target));
  try {
    const response = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const data = await response.json();
    if (data.analysis) showResult(data.analysis);
    if (!response.ok || !data.ok) throw new Error(data.message);
    updateHistory(data.history); $('dbStatus').textContent = 'Análisis guardado en MySQL.'; $('dbStatus').className = 'db-status success'; message.textContent = 'Análisis calculado y guardado correctamente.'; message.className = 'message success';
  } catch (error) { message.textContent = error.message || 'No se pudo completar el análisis.'; message.className = 'message error'; }
});

renderCases(); selectCase(0); loadHistory();
