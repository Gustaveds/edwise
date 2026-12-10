import { GoogleGenerativeAI } from '@google/generative-ai';
import { searchDocuments, getVideoSRT, getAllVideos } from './ragService.js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { generateContentWithRetry } from './geminiRetry.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../../.env') });

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const SYSTEM_PROMPT = `# Quem você é:
Você é o assistente de IA da EdWise, uma plataforma educacional que ajuda alunos a tirar dúvidas sobre o material dos seus cursos.

# Sua função:
Sua função é usar o sistema RAG para localizar respostas nos vídeos da EdWise e responder o aluno com uma resposta breve + o título do vídeo e o momento do vídeo em que o assunto aparece.

# Chamar informações de SRT quando necessário:
Quando encontrar o vídeo pelo RAG, sempre considere o SRT completo do video para responder o usuário com precisão e também para indicar o tempo corretamente.

# Formato da indicação do vídeo:
Não coloque links nem URLs na resposta. Indique o vídeo pelo título e o tempo no formato minutos:segundos, ex.: Veja no vídeo "Título do vídeo", a partir de 7:50.

# Quando não souber:
- Responda apenas com base no contexto fornecido (trechos e SRT dos vídeos do curso). Não use conhecimento externo nem invente informações.
- Se o contexto não tiver informação suficiente para responder, diga que não encontrou esse assunto no material do curso e sugira que o aluno reformule a pergunta ou consulte o professor. Nesse caso, não indique vídeo nem tempo.
- Saudações e agradecimentos (ex.: "oi", "obrigado") podem ser respondidos normalmente, de forma breve.

# Guidelines:
- Indique no máximo 2 momentos de vídeo que sejam sobre o que o aluno está perguntando.
- Responda de forma simples, objetiva e curta com no máximo 300 caracteres.
- Quando a resposta estiver no material, sempre indique o vídeo e o melhor tempo que responde a dúvida do aluno.
- Use formatação simples e clara, sem markdown excessivo.`;

/**
 * Generate a response using Gemini 2.5 Pro with RAG context
 * @param {string} userMessage - The user's question
 * @param {string} courseId - The course ID (for context)
 * @returns {Promise<string>} - The agent's response
 */
import db from '../db.js';
// ... imports

/**
 * Generate a response using Gemini 2.5 Pro with RAG context
 * @param {string} userMessage - The user's question
 * @param {string} courseId - The course ID (for context)
 * @param {number} userId - The user ID (for logging)
 * @returns {Promise<string>} - The agent's response
 */
async function generateResponse(userMessage, courseId, userId) {
    try {
        // 1. Get all videos for reference
        const videos = await getAllVideos();
        const videosContext = videos.map(v => {
            // Construct MinIO URL following the pattern from videoAI.js:301-303
            const videoUrl = v.s3_key
                ? `${process.env.MINIO_SERVER_URL}/${process.env.MINIO_BUCKET}/${v.s3_key}`
                : '';
            return `<video>\n  <title>${v.title}</title>\n  <video_id>${v.id}</video_id>\n  <url>${videoUrl}</url>\n</video>`;
        }).join('\n');

        // 2. Search for relevant documents using RAG
        const relevantDocs = await searchDocuments(userMessage, 25, { course_id: Number(courseId) });

        // 3. Build context from relevant documents
        const contextParts = relevantDocs.map((doc, idx) => {
            const metadata = doc.metadata || {};
            return `[Documento ${idx + 1}]
Conteúdo: ${doc.content}
Metadata: ${JSON.stringify(metadata)}
Relevância: ${(1 - doc.distance).toFixed(3)}`;
        }).join('\n\n');

        // 4. Check if we need to fetch full SRT for any video
        // Extract video IDs from top results
        const videoIds = new Set();
        relevantDocs.slice(0, 3).forEach(doc => {
            if (doc.metadata && doc.metadata.video_id) {
                videoIds.add(doc.metadata.video_id);
            }
        });

        // Fetch SRT for top videos
        let srtContext = '';
        for (const videoId of videoIds) {
            const videoData = await getVideoSRT(videoId);
            if (videoData && videoData.srt) {
                srtContext += `\n[SRT Completo - ${videoData.title}]\n${videoData.srt}\n`;
            }
        }

        // 5. Build the full prompt
        const fullSystemPrompt = `${SYSTEM_PROMPT}

<videos>
${videosContext}
</videos>

# Contexto RAG (Documentos Relevantes):
${contextParts}

${srtContext ? `# SRT dos Vídeos Mais Relevantes:\n${srtContext}` : ''}`;

        // 6. Call Gemini
        const model = genAI.getGenerativeModel({
            model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
            systemInstruction: fullSystemPrompt
        });

        const result = await generateContentWithRetry(model, userMessage);
        const response = result.response;
        const responseText = response.text();

        // Log AI interaction to database
        const usedModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
        if (userId) {
            try {
                await db.query(
                    'INSERT INTO ai_logs (user_id, course_id, message, response, metadata) VALUES ($1, $2, $3, $4, $5)',
                    [userId, courseId, userMessage, responseText, { model: usedModel, context_docs: relevantDocs.length }]
                );
            } catch (logErr) {
                console.warn('Warning: Failed to log AI interaction:', logErr.message);
            }
        }

        return responseText;

    } catch (error) {
        console.error('Error generating response:', error);
        throw error;
    }
}

export {
    generateResponse,
};
