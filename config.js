// Configuração do Supabase (veja o README, passo 1).
// Copie de Supabase → Project Settings → API: "Project URL" e a chave "anon public".
// A chave anon é pública por natureza: quem protege os dados são as regras de acesso (RLS)
// criadas por supabase/schema.sql, que só liberam e-mails autorizados.
//
// Com os dois campos vazios, a aplicação roda em MODO DEMONSTRAÇÃO:
// sem login, e as edições ficam salvas só no navegador de quem está usando.
window.APP_CONFIG = {
  SUPABASE_URL: 'https://urhvebkbsionalncvhem.supabase.co',
  // true: sem login; qualquer pessoa com o link vê e edita (o campo Bolsa segue cifrado).
  ACESSO_LIVRE: true,
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVyaHZlYmtic2lvbmFsbmN2aGVtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYwNzY4NjgsImV4cCI6MjExMTY1Mjg2OH0.5OdtUB3TKMYcZZ5UyQ0ZLx0TT-u57mwmDDbxs22UgpU',
};
