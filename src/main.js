// src/main.js
import { appState } from './core/state.js';
import { machineSensor } from './sensors/light-trigger.js';
import { formatClock, formatNumber } from './utils/formatters.js';
import { calculateStability } from './utils/math.js';

// Mapeamento de Elementos do DOM
const dom = {
    timer: document.getElementById('main-timer'),
    btnStart: document.getElementById('btn-start'),
    btnPause: document.getElementById('btn-pause'),
    btnCycle: document.getElementById('btn-cycle'),
    btnReset: document.getElementById('btn-reset'),
    btnToggleSensor: document.getElementById('btn-toggle-sensor'),
    sensorVideo: document.getElementById('sensor-video'),
    sensorCanvas: document.getElementById('sensor-canvas'),
    sliderSensibility: document.getElementById('sensor-sensibility'),
    listCycles: document.getElementById('list-cycles'),
    metricStability: document.getElementById('metric-stability'),
    metricTotalCycles: document.getElementById('metric-total-cycles'),
    metricAvgTime: document.getElementById('metric-avg-time')
};

// Inicialização da Aplicação
document.addEventListener('DOMContentLoaded', async () => {
    // Carrega o estado inicial do IndexedDB
    await appState.initialize();
    
    // Liga a atualização do DOM às alterações de estado (Reatividade)
    appState.subscribe(renderUI);
    
    // Configura os Listeners de Eventos
    setupEventListeners();
});

// Atualização Visual (Render)
function renderUI(state) {
    // 1. Atualiza o Cronómetro com precisão de centésimas se estiver ativo
    dom.timer.textContent = formatClock(state.elapsedTime, true);
    
    // 2. Controla o estado de ativação dos botões
    dom.btnStart.disabled = state.isTiming;
    dom.btnPause.disabled = !state.isTiming;
    dom.btnCycle.disabled = !state.isTiming;
    
    // 3. Renderiza a lista de ciclos sem recriar toda a tabela (Performance)
    dom.listCycles.innerHTML = state.cycles.map((cycle, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${formatClock(cycle.duration, true)}</td>
            <td>${new Date(cycle.timestamp).toLocaleTimeString()}</td>
            <td>
                <button class="btn-delete" data-id="${cycle.id}" style="background:transparent; border:none; color:#f75a68; cursor:pointer;">Remover</button>
            </td>
        </tr>
    `).reverse().join(''); // Mostra os mais recentes no topo

    // 4. Recalcula e Renderiza as Métricas em Tempo Real
    const durations = state.cycles.map(c => c.duration);
    const totalCycles = durations.length;
    const avgTime = totalCycles > 0 ? durations.reduce((a, b) => a + b, 0) / totalCycles : 0;
    const stability = calculateStability(durations);

    dom.metricTotalCycles.textContent = totalCycles;
    dom.metricAvgTime.textContent = formatClock(avgTime, false);
    dom.metricStability.textContent = `${formatNumber(stability, 100, 1)}%`;
}

// Configuração dos Listeners de Ações
function setupEventListeners() {
    // Cliques nos botões do cronómetro
    dom.btnStart.addEventListener('click', () => appState.startTimer());
    dom.btnPause.addEventListener('click', () => appState.pauseTimer());
    dom.btnCycle.addEventListener('click', () => appState.recordCycle());
    dom.btnReset.addEventListener('click', () => {
        if (confirm('Tem a certeza de que deseja apagar todos os ciclos medidos?')) {
            appState.resetAll();
        }
    });

    // Delegação de eventos para remoção de ciclos individuais
    dom.listCycles.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-delete')) {
            const id = e.target.getAttribute('data-id');
            appState.removeCycle(id);
        }
    });

    // Controle do Sensor de Câmara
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
                dom.btnToggleSensor.textContent = 'Erro na Câmara';
                dom.btnToggleSensor.className = 'btn btn-danger';
                alert('Não foi possível aceder à câmara para o sensor.');
            }
        }
    });

    // Atualização em tempo real da sensibilidade do sensor
    dom.sliderSensibility.addEventListener('input', (e) => {
        machineSensor.setSensibility(parseInt(e.target.value, 10));
    });

    // Atalhos de Teclado Profissionais (Agilidade no chão de fábrica)
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            e.preventDefault(); // Impede o scroll da página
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

    // Ouve o gatilho autónomo do sensor óptico para dar um piscar visual na tela
    window.addEventListener('sensor-triggered', () => {
        dom.timer.style.color = '#00b37e';
        setTimeout(() => { dom.timer.style.color = '#fff'; }, 200);
    });
}