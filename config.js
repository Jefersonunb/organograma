// Configuração do Supabase (veja o README, passo 1).
// Copie de Supabase → Project Settings → API: "Project URL" e a chave "anon public".
// A chave anon é pública por natureza: quem protege os dados são as regras de acesso (RLS)
// criadas por supabase/schema.sql, que só liberam e-mails autorizados.
//
// Com os dois campos vazios, a aplicação roda em MODO DEMONSTRAÇÃO:
// sem login, e as edições ficam salvas só no navegador de quem está usando.
window.APP_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
};
