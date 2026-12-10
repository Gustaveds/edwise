import db from '../db.js';

/**
 * Liga quizzes e flashcards gerados pela IA à aula (conteúdo) em que foram
 * criados, para que cada aula liste apenas os seus. Itens antigos ficam com
 * content_id NULL (sem aula) e continuam visíveis na página de itens salvos.
 */
export default async function runMigration() {
    await db.query(`
        ALTER TABLE generated_quizzes
        ADD COLUMN IF NOT EXISTS content_id INTEGER REFERENCES contents(id) ON DELETE CASCADE;
    `);
    await db.query(`
        ALTER TABLE saved_flashcards
        ADD COLUMN IF NOT EXISTS content_id INTEGER REFERENCES contents(id) ON DELETE CASCADE;
    `);
    console.log('✅ Column "content_id" added to "generated_quizzes" and "saved_flashcards".');
}
