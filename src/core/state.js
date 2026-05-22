// src/core/state.js
import { saveState, loadState } from './db.js';
import { generateId } from '../utils/formatters.js';

const INITIAL_STATE = {
    currentConfig: {
        taktTimeAlvo: 0,
        tempoDisponivel: 480, // minutos padrão de um turno
        paradasPlanejadas: 0,
        pecasDefeituosas: 0,
        maquinaNome: '',
        operacaoNome: ''
    },
    isTiming: false,
    startTime: null,
    elapsedTime: 0,
    cycles: [],        // [{id, duration, timestamp}]
    interruptions: []  // [{id, type, reason, duration, timestamp}]
};

export class StateManager {
    constructor() {
        this.state = { ...INITIAL_STATE };
        this.listeners = new Set();
        this.timerInterval = null;
    }

    async initialize() {
        const saved = await loadState('crono_current_state');
        if (saved) {
            // Garante que estruturas de arrays não quebrem se o modelo antigo diferir
            this.state = { 
                ...INITIAL_STATE, 
                ...saved,
                currentConfig: { ...INITIAL_STATE.currentConfig, ...saved.currentConfig },
                cycles: Array.isArray(saved.cycles) ? saved.cycles : [],
                interruptions: Array.isArray(saved.interruptions) ? saved.interruptions : []
            };
        }
        this.notify();
    }

    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    notify() {
        for (const listener of this.listeners) {
            try { listener(this.state); } catch (e) { console.error(e); }
        }
        saveState('crono_current_state', this.state).catch(console.error);
    }

    startTimer() {
        if (this.state.isTiming) return;
        
        this.state.isTiming = true;
        this.state.startTime = Date.now() - this.state.elapsedTime;
        this.notify();

        // Otimizado: atualização constante para alimentar a UI de forma fluida
        this.timerInterval = setInterval(() => {
            if (this.state.startTime) {
                this.state.elapsedTime = Date.now() - this.state.startTime;
                this.notify();
            }
        }, 40); // ~25 FPS, ideal para precisão visual sem engasgos
    }

    pauseTimer() {
        if (!this.state.isTiming) return;
        
        clearInterval(this.timerInterval);
        this.state.isTiming = false;
        this.notify();
    }

    recordCycle() {
        if (this.state.elapsedTime <= 0) return;

        const newCycle = {
            id: generateId(),
            duration: this.state.elapsedTime,
            timestamp: Date.now()
        };

        this.state.cycles.push(newCycle);
        this.state.startTime = Date.now();
        this.state.elapsedTime = 0;
        this.notify();
    }

    addInterruption(type, reason, durationMs) {
        const newInterruption = {
            id: generateId(),
            type, // 'micro', 'setup', 'falha'
            reason: reason || 'Não informada',
            duration: durationMs,
            timestamp: Date.now()
        };
        this.state.interruptions.push(newInterruption);
        this.notify();
    }

    removeCycle(id) {
        this.state.cycles = this.state.cycles.filter(c => c.id !== id);
        this.notify();
    }

    removeInterruption(id) {
        this.state.interruptions = this.state.interruptions.filter(i => i.id !== id);
        this.notify();
    }

    resetAll() {
        this.pauseTimer();
        this.state = JSON.parse(JSON.stringify(INITIAL_STATE));
        this.notify();
    }

    updateConfig(newConfig) {
        this.state.currentConfig = { ...this.state.currentConfig, ...newConfig };
        this.notify();
    }
}

export const appState = new StateManager();