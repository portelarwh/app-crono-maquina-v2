// src/sensors/light-trigger.js
import { appState } from '../core/state.js';

export class LightTriggerSensor {
    constructor() {
        this.stream = null;
        this.videoElement = null;
        this.canvasElement = null;
        this.ctx = null;
        this.isActive = false;
        
        // Configurações do algoritmo do sensor
        this.threshold = 30;         // Sensibilidade de mudança de cor/luz
        this.cooldownTime = 1500;    // Tempo de espera (ms) entre disparos automáticos
        this.lastTriggerTime = 0;
        this.previousFrameData = null;
        this.animationFrameId = null;
    }

    async start(videoEl, canvasEl, constraints = { video: { facingMode: 'environment' } }) {
        if (this.isActive) return;
        
        try {
            this.stream = await navigator.mediaDevices.getUserMedia(constraints);
            this.videoElement = videoEl;
            this.canvasElement = canvasEl;
            this.ctx = this.canvasElement.getContext('2d', { willReadFrequently: true });
            
            this.videoElement.srcObject = this.stream;
            await this.videoElement.play();
            
            this.isActive = true;
            this.previousFrameData = null;
            this.loop();
        } catch (error) {
            console.error('Falha ao inicializar câmara para sensor óptico:', error);
            throw error;
        }
    }

    stop() {
        this.isActive = false;
        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
        
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
        }
        
        if (this.videoElement) {
            this.videoElement.srcObject = null;
        }
        
        this.previousFrameData = null;
    }

    loop() {
        if (!this.isActive) return;

        if (this.videoElement.readyState === this.videoElement.HAVE_ENOUGH_DATA) {
            // Ajusta dimensões internas do canvas para processamento rápido leve (160x120)
            const width = 160;
            const height = 120;
            this.canvasElement.width = width;
            this.canvasElement.height = height;

            this.ctx.drawImage(this.videoElement, 0, 0, width, height);
            const currentFrame = this.ctx.getImageData(0, 0, width, height);

            if (this.previousFrameData) {
                this.analyzeFrame(currentFrame, width, height);
            }

            this.previousFrameData = currentFrame;
        }

        this.animationFrameId = requestAnimationFrame(() => this.loop());
    }

    analyzeFrame(currentFrame, width, height) {
        const curr = currentFrame.data;
        const prev = this.previousFrameData.data;
        let changedPixels = 0;
        const totalPixels = width * height;

        // Amostragem por saltos para extrema performance na main-thread
        for (let i = 0; i < curr.length; i += 16) {
            const rDiff = Math.abs(curr[i] - prev[i]);
            const gDiff = Math.abs(curr[i + 1] - prev[i + 1]);
            const bDiff = Math.abs(curr[i + 2] - prev[i + 2]);
            
            // Média de variação de cor/luz no pixel amostrado
            const totalDiff = (rDiff + gDiff + bDiff) / 3;

            if (totalDiff > this.threshold) {
                changedPixels++;
            }
        }

        const ratioChanged = (changedPixels / (totalPixels / 4)) * 100;

        // Se mais de 15% da cena mudar drasticamente, aciona o gatilho
        if (ratioChanged > 15) {
            const now = Date.now();
            if (now - this.lastTriggerTime > this.cooldownTime) {
                this.lastTriggerTime = now;
                this.triggerAction();
            }
        }
    }

    triggerAction() {
        // Lógica de negócio integrada: se estiver rodando, grava ciclo
        if (appState.state.isTiming) {
            appState.recordCycle();
            // Dispara feedback sonoro/visual customizável no front se necessário
            this.dispatchEvent('sensor-triggered');
        }
    }

    setSensibility(value) {
        // Converte escala amigável do usuário para o limite interno do algoritmo
        this.threshold = Math.max(5, Math.min(100, 105 - value));
    }

    dispatchEvent(name) {
        const event = new CustomEvent(name, { detail: { timestamp: Date.now() } });
        window.dispatchEvent(event);
    }
}

export const machineSensor = new LightTriggerSensor();