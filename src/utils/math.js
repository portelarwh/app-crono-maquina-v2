export function calculateStandardDeviation(times) {
    if (!Array.isArray(times) || times.length < 2) return 0;
    const n = times.length;
    const mean = times.reduce((a, b) => a + b, 0) / n;
    const variance = times.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (n - 1);
    return Math.sqrt(variance);
}

export function calculateStability(times) {
    if (!Array.isArray(times) || times.length === 0) return 100;
    const n = times.length;
    const mean = times.reduce((a, b) => a + b, 0) / n;
    if (mean === 0) return 100;
    
    const stdDev = calculateStandardDeviation(times);
    const cv = stdDev / mean;
    const stability = (1 - cv) * 100;
    return Math.max(0, Math.min(100, stability));
}

export function calculateOEE({
    tempoDisponivel = 0,
    paradasPlanejadas = 0,
    paradasNaoPlanejadas = 0,
    totalProduzido = 0,
    pecasDefeituosas = 0,
    taktTimeAlvo = 0
}) {
    const tempoCorrido = Math.max(0, tempoDisponivel - paradasPlanejadas);
    const tempoOperativo = Math.max(0, tempoCorrido - paradasNaoPlanejadas);
    
    const disponibilidade = tempoCorrido > 0 ? tempoOperativo / tempoCorrido : 0;
    
    const tempoOperativoSegundos = tempoOperativo * 60;
    const capacidadeTeorica = taktTimeAlvo > 0 ? tempoOperativoSegundos / taktTimeAlvo : 0;
    const performance = capacidadeTeorica > 0 ? Math.min(1, totalProduzido / capacidadeTeorica) : 0;
    
    const pecasBoas = Math.max(0, totalProduzido - pecasDefeituosas);
    const qualidade = totalProduzido > 0 ? pecasBoas / totalProduzido : 0;
    
    return {
        disponibilidade: Math.max(0, disponibilidade),
        performance: Math.max(0, performance),
        qualidade: Math.max(0, qualidade),
        oeeGlobal: disponibilidade * performance * qualidade
    };
}