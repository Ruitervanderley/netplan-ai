import React, { useState } from 'react';
import { ProjectState } from '../types';
import { X, FileText, Download, Copy, Check } from 'lucide-react';
import { useMaterialStats } from '../hooks/useMaterialStats';
import { PIXELS_PER_METER } from '../constants';

interface TechnicalMemorialProps {
    isOpen: boolean;
    onClose: () => void;
    project: ProjectState;
}

export const TechnicalMemorial: React.FC<TechnicalMemorialProps> = ({ isOpen, onClose, project }) => {
    const [copied, setCopied] = useState(false);
    const stats = useMaterialStats(
        project.nodes || [],
        project.connections || [],
        project.infrastructure || [],
        PIXELS_PER_METER
    );

    if (!isOpen) return null;

    // Generate the text content
    const generateContent = () => {
        const today = new Date().toLocaleDateString('pt-BR');
        const totalPoints = stats.cables.get('Cabo de Rede (CAT6)')?.count || 0;
        const totalCameras = Array.from(stats.devices.values()).filter(d => d.type.includes('CAMERA')).reduce((acc, curr) => acc + curr.count, 0);
        const totalInfra = stats.infrastructure.size > 0
            ? Array.from(stats.infrastructure.values()).map(i => `${i.count} segmentos de ${i.type}`).join(', ')
            : 'Não especificada';

        return `MEMORIAL DESCRITIVO TÉCNICO - PROJETO DE CABEAMENTO ESTRUTURADO / CFTV
Data da Emissão: ${today}

1. OBJETO
O presente documento tem por objetivo descrever as especificações técnicas e diretrizes para a execução do projeto de infraestrutura de dados, voz e segurança eletrônica (CFTV).

2. ESCOPO DO PROJETO
O projeto contempla o fornecimento de materiais e mão-de-obra para a instalação de:
- ${totalPoints} Pontos de Dados/Voz (Cabeamento Estruturado);
- ${totalCameras} Pontos de Monitoramento (Câmeras IP/Analógicas);
- Infraestrutura física necessária (Eletrodutos, Eletrocalhas, etc.);
- Certificação e Identificação de todos os pontos.

3. NORMAS APLICÁVEIS
A execução deverá seguir rigorosamente as normas vigentes, em especial:
- ANSI/TIA-568.2-D (Cabeamento de Par Trançado Balanceado);
- ANSI/TIA-569-E (Espaços e Caminhos de Telecomunicações);
- ANSI/TIA-606-B (Administração da Infraestrutura de Telecomunicações - Etiquetagem);
- ABNT NBR 14565 (Cabeamento Estruturado para edifícios comerciais).

4. ESPECIFICAÇÕES TÉCNICAS

4.1. CABEAMENTO HORIZONTAL
Será utilizado cabo UTP Categoria 6 (CAT6) ou superior, 100% cobre, com capa retardante a chama (CM/CMR/LSZH conforme ambiente).
O comprimento máximo do enlace permanente não deve exceder 90 metros.
Deve ser deixada uma reserva técnica (service loop) de 30cm nas caixas de passagem e 3m nos racks.

4.2. INFRAESTRUTURA
${Array.from(stats.infrastructure.values()).map(infra =>
            `- ${infra.type === 'CONDUIT' ? 'Eletrodutos' : infra.type}: Instalação aparente ou embutida conforme planta. Taxa de ocupação máxima de 40% (novas instalações).`
        ).join('\n')}

- Eletrodutos devem ser fixados a cada 1.5m.
- Curvas não devem exceder 90 graus, limitadas a 2 curvas entre caixas de passagem.

4.3. IDENTIFICAÇÃO (ETIQUETAGEM)
Todos os componentes (cabos, espelhos, patch panels) devem ser identificados de forma legível e durável.
Padrão adotado: [RACK]-[PATCH PANEL]-[PORTA] (Ex: R01-PP01-24).

5. RESUMO QUANTITATIVO ESTIMADO
- Total de Pontos de Rede: ${totalPoints}
- Total de Câmeras: ${totalCameras}
- Total de Cabos (Estimado): ${stats.summary.totalCableLength.toFixed(2)}m
- Potência Estimada (PoE/Ativos): ${stats.summary.totalPowerBudget}W

6. CONSIDERAÇÕES FINAIS
A contratada deverá entregar "As-Built" ao final da obra, contendo planta atualizada e relatórios de certificação (Scanner) para cada ponto de dados instalado.
`;
    };

    const content = generateContent();

    const handleCopy = () => {
        navigator.clipboard.writeText(content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', 'memorial_descritivo.txt');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-8">
            <div className="bg-slate-900 border border-slate-700 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">

                {/* Header */}
                <div className="flex items-center justify-between p-6 border-b border-slate-700 bg-slate-800/50 rounded-t-xl">
                    <div className="flex items-center gap-4">
                        <div className="p-3 bg-purple-600/20 rounded-lg border border-purple-500/30">
                            <FileText className="w-6 h-6 text-purple-400" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-bold text-white tracking-tight">Memorial Descritivo Técnico</h2>
                            <p className="text-slate-400 text-sm">Gerado automaticamente com base no projeto atual</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleCopy}
                            className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2"
                        >
                            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                            {copied ? 'Copiado!' : 'Copiar Texto'}
                        </button>
                        <button
                            onClick={handleDownload}
                            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-lg shadow-purple-900/20"
                        >
                            <Download className="w-4 h-4" />
                            Download .TXT
                        </button>
                        <button
                            onClick={onClose}
                            className="p-2 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-colors"
                        >
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-auto p-6 bg-slate-950 font-mono text-sm leading-relaxed text-slate-300">
                    <textarea
                        className="w-full h-full bg-transparent border-none resize-none focus:ring-0 text-slate-300 custom-scrollbar"
                        value={content}
                        readOnly
                    />
                </div>

                {/* Footer */}
                <div className="p-4 bg-slate-900 border-t border-slate-800 text-center text-xs text-slate-600">
                    NetPlan AI Professional Documentation Module
                </div>

            </div>
        </div>
    );
};
