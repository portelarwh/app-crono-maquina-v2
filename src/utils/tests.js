// src/utils/tests.js
import { calculateStandardDeviation, calculateStability, calculateOEE } from './math.js';

// Utilitário simples para agrupamento e asserção de testes
const suite = (name, testsBlock) => {
    console.log(`\n📦 Executando Suite: ${name}`);
    testsBlock();
};

const assert = (message, condition) => {
    if (condition) {
        console.log(` ✅ PASSOU: ${message}`);
    } else {
        console.error(` ❌ FALHOU: ${message}`);
    }
};

// --- CENÁRIOS DE TESTE ---

suite('Testes de Desvio Padrão e Estabilidade', () => {
    // Cenário 1: Processo ideal perfeitamente estável (Zero variação)
    const temposEstaveis = [10000, 10000, 10000, 10000]; 
    const stdDevEstavel = calculateStandardDeviation(temposEstaveis);
    const estabilidadeEstavel = calculateStability(temposEstaveis);

    assert('Desvio padrão de tempos idênticos deve ser 0', stdDevEstavel === 0);
    assert('Estabilidade de tempos idênticos deve ser 100%', estabilidadeEstavel === 100);

    // Cenário 2: Processo instável com alta variação
    const temposVariaveis = [10000, 15000, 8000, 22000]; // Média = 13750
    const estabilidadeVariavel = calculateStability(temposVariaveis);
    
    assert('Estabilidade deve decrescer quando há alta variação de ciclos', estabilidadeVariavel < 100);
    assert('Estabilidade não deve retornar valores negativos', estabilidadeVariavel >= 0);
});

suite('Testes de Lógica de OEE (Lean Manufacturing)', () => {
    // Cenário 1: Fábrica Perfeita (100% de eficiência em tudo)
    const oeePerfeito = calculateOEE({
        tempoDisponivel: 480,
        paradasPlanejadas: 30,     // Tempo Corrido = 450 min
        paradasNaoPlanejadas: 0,   // Tempo Operativo = 450 min
        totalProduzido: 2700,      // 2700 peças em 450 min com Takt de 10s = 100% performance
        pecasDefeituosas: 0,
        taktTimeAlvo: 10
    });

    assert('Disponibilidade deve ser 100% (1.0) se não houve paradas quebras', oeePerfeito.disponibilidade === 1);
    assert('Performance deve ser 100% (1.0) se bateu a meta do Takt', oeePerfeito.performance === 1);
    assert('Qualidade deve ser 100% (1.0) se houve zero refugo', oeePerfeito.qualidade === 1);
    assert('OEE Global deve ser 100% (1.0) no cenário perfeito', oeePerfeito.oeeGlobal === 1);

    // Cenário 2: Fábrica Real (Com perdas acumuladas)
    const oeeReal = calculateOEE({
        tempoDisponivel: 480,
        paradasPlanejadas: 30,      // Tempo Corrido = 450 min
        paradasNaoPlanejadas: 45,    // Perda de Disponibilidade (10% de parada) -> Disp = 0.90
        totalProduzido: 2000,
        pecasDefeituosas: 100,      // Perda de Qualidade -> Qualidade = 1900 / 2000 = 0.95
        taktTimeAlvo: 10            // Capacidade teórica em 405 min = 2430 peças. Perf = 2000/2430 = ~0.823
    });

    assert('Disponibilidade deve refletir o impacto das paradas de quebra', oeeReal.disponibilidade === 0.9);
    assert('Qualidade deve calcular a proporção correta de peças boas', oeeReal.qualidade === 0.95);
    assert('OEE Global deve ser a multiplicação dos três fatores (A x P x Q)', oeeReal.oeeGlobal > 0 && oeeReal.oeeGlobal < 0.8);
});