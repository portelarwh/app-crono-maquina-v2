// src/utils/reports.js
import { formatClock, formatNumber } from './formatters.js';
import { calculateOEE, calculateStability } from './math.js';

/**
 * Gera a string formatada com os dados de OEE e ciclos para envio via WhatsApp
 * @param {Object} state - Estado atual da aplicação
 * @returns {string} Texto formatado para URI
 */
export function generateWhatsAppText(state) {
    const durations = state.cycles.map(c => c.duration);
    const totalProduzido = durations.length;
    
    const paradasNaoPlanejadas = state.interruptions.reduce((acc, curr) => acc + parseFloat(curr.duration), 0);

    const oee = calculateOEE({
        tempoDisponivel: parseFloat(state.currentConfig.tempoDisponivel),
        paradasPlanejadas: parseFloat(state.currentConfig.paradasPlanejadas),
        paradasNaoPlanejadas: paradasNaoPlanejadas,
        totalProduzido: totalProduzido,
        pecasDefeituosas: parseInt(state.currentConfig.pecasDefeituosas || 0),
        taktTimeAlvo: parseFloat(state.currentConfig.taktTimeAlvo)
    });

    const stability = calculateStability(durations);
    const pecasBoas = Math.max(0, totalProduzido - parseInt(state.currentConfig.pecasDefeituosas || 0));

    let text = `*📊 RELATÓRIO DE CRONOANÁLISE PRO*\n`;
    text += `*Data:* ${new Date().toLocaleDateString()} - ${new Date().toLocaleTimeString()}\n`;
    text += `------------------------------------------\n`;
    text += `*⚙️ Indicadores de OEE:*\n`;
    text += `• OEE Global: ${formatNumber(oee.oeeGlobal * 100, 0, 1)}%\n`;
    text += `• Disponibilidade: ${formatNumber(oee.disponibilidade * 100, 100, 1)}%\n`;
    text += `• Performance: ${formatNumber(oee.performance * 100, 0, 1)}%\n`;
    text += `• Qualidade: ${formatNumber(oee.qualidade * 100, 100, 1)}%\n`;
    text += `• Estabilidade Processo: ${formatNumber(stability, 100, 1)}%\n`;
    text += `------------------------------------------\n`;
    text += `*📦 Produção:*\n`;
    text += `• Total Processado: ${totalProduzido} peças\n`;
    text += `• Peças Boas: ${pecasBoas}\n`;
    text += `• Refugos (Defeitos): ${state.currentConfig.pecasDefeituosas}\n`;
    text += `• Paradas Não Planejadas: ${paradasNaoPlanejadas} min\n`;

    return encodeURIComponent(text);
}

/**
 * Invoca a biblioteca jsPDF para converter elementos visuais do app em um PDF estruturado
 * @param {HTMLElement} elementToCapture - Elemento conteiner do DOM para gerar imagem
 */
export async function exportPDFWithCanvas(elementToCapture) {
    if (!window.html2canvas || !window.jspdf) {
        alert("Bibliotecas de exportação (html2canvas/jsPDF) não foram carregadas.");
        return;
    }

    try {
        const canvas = await window.html2canvas(elementToCapture, {
            scale: 2, // Aumenta a resolução do PDF final
            useCORS: true,
            backgroundColor: "#121214"
        });

        const imgData = canvas.toDataURL('image/png');
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        
        const imgWidth = 210; // Largura A4 em mm
        const pageHeight = 295; // Altura A4 em mm
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        let heightLeft = imgHeight;
        let position = 0;

        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;

        // Gerenciamento de quebra automática de páginas caso o histórico de ciclos seja longo
        while (heightLeft >= 0) {
            position = heightLeft - imgHeight;
            pdf.addPage();
            pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }

        pdf.save(`relatorio-cronoanalise-${Date.now()}.pdf`);
    } catch (error) {
        console.error("Erro ao gerar PDF corporativo:", error);
        alert("Ocorreu um erro técnico ao compilar o arquivo PDF.");
    }
}