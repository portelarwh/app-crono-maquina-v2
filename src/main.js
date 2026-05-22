// src/main.js
import { generateWhatsAppText, exportPDFWithCanvas } from './utils/reports.js';
import { appState } from './core/state.js';
import { machineSensor } from './sensors/light-trigger.js';
import { formatClock, formatNumber } from './utils/formatters.js';
import { calculateStability, calculateOEE } from './utils/math.js';

// Mapeamento Estendido do DOM
const dom = {
    timer: document.getElementById('main-timer'),
    btnStart: document.getElementById('btn-start'),
    btnPause: document.getElementById('btn-pause'),
    btnCycle: document.getElementById('btn-cycle'),
    btnStopLoss: document.getElementById('btn-stop-loss'),
    btnToggleSensor: document.getElementById('btn-toggle-sensor'),
    sensorVideo: document.getElementById('sensor-video'),
    sensorCanvas: document.getElementById('sensor-canvas'),
    sliderSensibility: document.getElementById('sensor-sensibility'),
    listCycles: document.getElementById('list-cycles'),
    listInterruptions: document.getElementById('list-interruptions'),
    btnExportPDF: document.getElementById('btn-export-pdf'),
    btnShareWhatsapp: document.getElementById('btn-share-whatsapp'),
    printArea: document.getElementById('print-area'),
    
    // Indicadores OEE
    metricOee: document.getElementById('metric-oee'),
    metricStability: document.getElementById('metric-stability'),
    metricAvailability: document.getElementById('metric-availability'),
    metricPerformance: document.getElementById('metric-performance'),
    metricQuality: document.getElementById('metric-quality'),
    metricTotalCycles: document.getElementById('metric-total-cycles'),
    
    // Formulários e Modais
    formConfig: document.getElementById('form-config'),
    cfgTakt: document.getElementById('cfg-takt'),
    cfgDispo: document.getElementById('cfg-dispo'),
    cfgPlanejado: document.getElementById('cfg-planejado'),
    cfgDefeitos: document.getElementById('cfg-defeitos'),
    
    modalInterruption: document.getElementById('modal-interruption'),
    formInterruption: document.getElementById('form-interruption'),
    intType: document.getElementById('int-type'),
    intReason: document.getElementById('int-reason'),
    intDuration: document.getElementById('int-duration'),
    btnCloseModal: document.getElementById('btn-close-modal')
};

// Inicialização da Aplicação
document.addEventListener('DOMContentLoaded', async () => {
    
    // 1. CÓDIGO DO SERVICE WORKER (PWA)
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js')
            .then(() => console.log('Service Worker V2 registrado com sucesso!'))
            .catch(err => console.error('Falha ao registrar Service Worker:', err));
    }

    // 2. MONITOR DE CONECTIVIDADE VISUAL
    const statusEl = document.getElementById('connection-status');
    const updateOnlineStatus = () => {
        if (navigator.onLine) {
            statusEl.textContent = 'Modo Local Protegido (Online)';
            statusEl.style.color = 'var(--color-success)';
        } else {
            statusEl.textContent = 'Modo Chão de Fábrica (100% Offline)';
            statusEl.style.color = 'var(--color-warning)';
        }
    };
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus(); // Executa a primeira verificação

    // 3. INICIALIZAÇÃO DO ESTADO
    await appState.initialize();
    
    // Sincroniza inputs da UI com o estado que estava salvo no DB
    populateConfigInputs(appState.state.currentConfig);
    
    appState.subscribe(renderUI);
    setupEventListeners();
});

// Preenche os campos do formulário com as configurações salvas
function populateConfigInputs(cfg) {
    dom.cfgTakt.value = cfg.taktTimeAlvo;
    dom.cfgDispo.value = cfg.tempoDisponivel;
    dom.cfgPlanejado.value = cfg.paradasPlanejadas;
    dom.cfgDefeitos.value = cfg.pecasDefeituosas;
}

// Atualização Visual Automatizada (Reativa)
function renderUI(state) {
    dom.timer.textContent = formatClock(state.elapsedTime, true);
    dom.btnStart.disabled = state.isTiming;
    dom.btnPause.disabled = !state.isTiming;
    dom.btnCycle.disabled = !state.isTiming;
    
    // Render de Ciclos
    dom.listCycles.innerHTML = state.cycles.map((c, i) => `
        <tr>
            <td>Ciclo #${i + 1}</td>
            <td>${formatClock(c.duration, true)}</td>
            <td>${new Date(c.timestamp).toLocaleTimeString()}</td>
            <td><button class="btn-del-cycle" data-id="${c.id}" style="background:none;border:none;color:#f75a68;cursor:pointer;">Apagar</button></td>
        </tr>
    `).reverse().join('');

    // Render de Paradas / Interrupções
    dom.listInterruptions.innerHTML = state.interruptions.map(int => `
        <tr>
            <td>${new Date(int.timestamp).toLocaleTimeString()}</td>
            <td><span style="color:var(--color-warning); font-weight:bold;">${int.type.toUpperCase()}</span></td>
            <td>${int.reason}</td>
            <td>${int.duration} min</td>
            <td><button class="btn-del-int" data-id="${int.id}" style="background:none;border:none;color:#f75a68;cursor:pointer;">Remover</button></td>
        </tr>
    `).reverse().join('');

    // Execução dos Cálculos Lean de OEE
    const durations = state.cycles.map(c => c.duration);
    const totalProduzido = durations.length;
    
    // Soma total das paradas não planejadas em minutos lançadas no histórico
    const paradasNaoPlanejadas = state.interruptions.reduce((acc, curr) => acc + parseFloat(curr.duration), 0);

    const oeeResults = calculateOEE({
        tempoDisponivel: parseFloat(state.currentConfig.tempoDisponivel),
        paradasPlanejadas: parseFloat(state.currentConfig.paradasPlanejadas),
        paradasNaoPlanejadas: paradasNaoPlanejadas,
        totalProduzido: totalProduzido,
        pecasDefeituosas: parseInt(state.currentConfig.pecasDefeituosas || 0),
        taktTimeAlvo: parseFloat(state.currentConfig.taktTimeAlvo)
    });

    const stability = calculateStability(durations);

    // Atualização dos nós do DOM com tratamento de exibição por porcentagem
    dom.metricTotalCycles.textContent = Math.max(0, totalProduzido - parseInt(state.currentConfig.pecasDefeituosas || 0));
    dom.metricStability.textContent = `${formatNumber(stability, 100, 1)}%`;
    dom.metricOee.textContent = `${formatNumber(oeeResults.oeeGlobal * 100, 0, 1)}%`;
    dom.metricAvailability.textContent = `${formatNumber(oeeResults.disponibilidade * 100, 100, 1)}%`;
    dom.metricPerformance.textContent = `${formatNumber(oeeResults.performance * 100, 0, 1)}%`;
    dom.metricQuality.textContent = `${formatNumber(oeeResults.qualidade * 100, 100, 1)}%`;
}

// Configuração dos Listeners de Ações
function setupEventListeners() {
    // 1. Controles do Cronômetro
    dom.btnStart.addEventListener('click', () => appState.startTimer());
    dom.btnPause.addEventListener('click', () => appState.pauseTimer());
    dom.btnCycle.addEventListener('click', () => appState.recordCycle());
    
    // 2. Controlo do Formulário de Parâmetros Operacionais
    dom.formConfig.addEventListener('submit', (e) => {
        e.preventDefault();
        appState.updateConfig({
            taktTimeAlvo: parseFloat(dom.cfgTakt.value) || 0,
            tempoDisponivel: parseFloat(dom.cfgDispo.value) || 480,
            paradasPlanejadas: parseFloat(dom.cfgPlanejado.value) || 0,
            pecasDefeituosas: parseInt(dom.cfgDefeitos.value) || 0
        });
        alert('Parâmetros industriais atualizados com sucesso!');
    });

    // 3. Controlo do Modal de Paradas
    dom.btnStopLoss.addEventListener('click', () => { dom.modalInterruption.style.display = 'flex'; });
    dom.btnCloseModal.addEventListener('click', () => { dom.modalInterruption.style.display = 'none'; });
    
    dom.formInterruption.addEventListener('submit', (e) => {
        e.preventDefault();
        appState.addInterruption(
            dom.intType.value,
            dom.intReason.value,
            parseFloat(dom.intDuration.value) || 0
        );
        dom.formInterruption.reset();
        dom.modalInterruption.style.display = 'none';
    });

    // 4. Delegação de cliques para exclusões (Ciclos e Paradas)
    dom.listCycles.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-del-cycle')) appState.removeCycle(e.target.dataset.id);
    });
    dom.listInterruptions.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-del-int')) appState.removeInterruption(e.target.dataset.id);
    });

    // 5. Sensor de Câmera
    dom.btnToggleSensor.addEventListener('click', async () => {
        if (machineSensor.isActive) {
            machineSensor.stop();
            dom.btnToggleSensor.textContent = 'Ativar Sensor';
            dom.btnToggleSensor.className = 'btn btn-secondary';
        } else {
            try {
                dom.btnToggleSensor.textContent = 'A ligar...';
                await machineSensor.start(dom.sensorVideo, dom.sensorCanvas);
                dom.btnToggleSensor.textContent = 'Sensor Ativo';
                dom.btnToggleSensor.className = 'btn btn-success';
            } catch (err) {
                dom.btnToggleSensor.textContent = 'Erro';
                dom.btnToggleSensor.className = 'btn btn-danger';
            }
        }
    });

    // 6. Atualização da sensibilidade do sensor
    dom.sliderSensibility.addEventListener('input', (e) => {
        machineSensor.setSensibility(parseInt(e.target.value, 10));
    });

    // 7. Atalhos de Teclado
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            e.preventDefault();
            if (appState.state.isTiming) {
                appState.pauseTimer();
            } else {
                appState.startTimer();
            }
        } else if (e.code === 'Enter' && appState.state.isTiming) {
            e.preventDefault();
            appState.recordCycle();
        }
    });

    // 8. Feedback visual do sensor óptico
    window.addEventListener('sensor-triggered', () => {
        dom.timer.style.color = '#00b37e';
        setTimeout(() => { dom.timer.style.color = '#fff'; }, 200);
    });

    // 9. Ações de Exportação e Relatórios
    dom.btnShareWhatsapp.addEventListener('click', () => {
        const text = generateWhatsAppText(appState.state);
        const url = `https://api.whatsapp.com/send?text=${text}`;
        window.open(url, '_blank');
    });

    dom.btnExportPDF.addEventListener('click', async () => {
        dom.btnExportPDF.textContent = "A processar...";
        dom.btnExportPDF.disabled = true;
        
        await exportPDFWithCanvas(dom.printArea);
        
        dom.btnExportPDF.textContent = "Exportar PDF Técnico";
        dom.btnExportPDF.disabled = false;
    });
}