import { GoogleGenAI } from "@google/genai";
import { ProjectState } from "../types";

export class GeminiServiceError extends Error {
  constructor(
    message: string,
    public code?: string,
    public statusCode?: number
  ) {
    super(message);
    this.name = 'GeminiServiceError';
  }
}

export const analyzeNetworkProject = async (
  project: ProjectState, 
  userQuery: string
): Promise<string> => {
  // Validação de entrada
  if (!userQuery || userQuery.trim().length === 0) {
    throw new GeminiServiceError('A pergunta não pode estar vazia.', 'EMPTY_QUERY');
  }

  // Verificar se a API key está configurada
  const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiServiceError(
      'Chave da API Gemini não configurada. Configure GEMINI_API_KEY no arquivo .env.local',
      'MISSING_API_KEY'
    );
  }

  let ai: GoogleGenAI;
  try {
    ai = new GoogleGenAI({ apiKey });
  } catch (error) {
    console.error('Erro ao inicializar cliente Gemini:', error);
    throw new GeminiServiceError(
      'Erro ao inicializar serviço de IA. Verifique a configuração.',
      'INIT_ERROR'
    );
  }

  // Simplify project state for the AI to reduce token usage and noise
  const simpleNodes = project.nodes.map(n => ({
    id: n.id,
    type: n.type,
    label: n.label,
    config: n.config
  }));

  const simpleConnections = project.connections.map(c => ({
    source: c.sourceId,
    target: c.targetId,
    length: c.metadata?.length ? c.metadata.length + 'm' : 'auto-calc'
  }));

  const context = JSON.stringify({
    nodes: simpleNodes,
    connections: simpleConnections
  }, null, 2);

  // Limitar tamanho do contexto para evitar erros de token
  const MAX_CONTEXT_LENGTH = 8000;
  if (context.length > MAX_CONTEXT_LENGTH) {
    console.warn('Contexto muito grande, truncando...');
  }

  const systemInstruction = `
    Você é um Engenheiro Sênior de Redes e Sistemas de Segurança Eletrônica (CFTV).
    O usuário fornecerá um JSON representando um diagrama de rede/CFTV e uma pergunta.
    
    Seus objetivos:
    1. Validar o design (ex: verificar se câmeras estão ligadas a NVRs ou switches, se há gargalos).
    2. Estimar largura de banda (bandwidth) se solicitado.
    3. Sugerir modelos de equipamentos se forem genéricos.
    4. Recomendar tipos de cabos (Cat6 vs Fibra) baseado no contexto e distâncias.
    5. **SEMPRE responda em Português do Brasil (pt-BR).**
    6. Seja conciso, técnico e prestativo. Use Markdown para formatar.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `
        Contexto (JSON do Projeto):
        ${context.substring(0, MAX_CONTEXT_LENGTH)}
        
        Pergunta do Usuário:
        ${userQuery}
      `,
      config: {
        systemInstruction: systemInstruction,
      }
    });

    if (!response) {
      throw new GeminiServiceError('Resposta vazia da API.', 'EMPTY_RESPONSE');
    }

    const text = response.text;
    if (!text || text.trim().length === 0) {
      throw new GeminiServiceError('Não foi possível gerar uma resposta.', 'NO_TEXT_RESPONSE');
    }

    return text;
  } catch (error) {
    console.error("Gemini API Error:", error);

    // Tratamento específico de erros
    if (error instanceof GeminiServiceError) {
      throw error;
    }

    // Erros de rede/timeout
    if (error instanceof Error) {
      if (error.message.includes('network') || error.message.includes('fetch')) {
        throw new GeminiServiceError(
          'Erro de conexão. Verifique sua internet e tente novamente.',
          'NETWORK_ERROR'
        );
      }
      if (error.message.includes('timeout')) {
        throw new GeminiServiceError(
          'Tempo de espera esgotado. Tente novamente com uma pergunta mais curta.',
          'TIMEOUT_ERROR'
        );
      }
      if (error.message.includes('quota') || error.message.includes('rate limit')) {
        throw new GeminiServiceError(
          'Limite de requisições excedido. Aguarde alguns minutos e tente novamente.',
          'RATE_LIMIT_ERROR'
        );
      }
      if (error.message.includes('401') || error.message.includes('unauthorized')) {
        throw new GeminiServiceError(
          'Chave da API inválida ou expirada. Verifique a configuração.',
          'AUTH_ERROR',
          401
        );
      }
    }

    // Erro genérico
    throw new GeminiServiceError(
      'Erro ao processar sua solicitação. Tente novamente mais tarde.',
      'UNKNOWN_ERROR'
    );
  }
};