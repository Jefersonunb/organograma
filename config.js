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

// Desenvolvimento local (container): em localhost, config.local.js (gerado por
// scripts/dev-iniciar.sh e fora do Git) troca o banco da nuvem pelo Supabase local.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && location.port === '3000') {
  document.write('<script src="config.local.js?' + Date.now() + '"><\/script>');
  document.addEventListener('DOMContentLoaded', () => {
    if (window.APP_CONFIG.AMBIENTE !== 'local') return;
    const selo = document.createElement('div');
    selo.textContent = 'Ambiente local · banco de testes';
    selo.title = 'Edições aqui vão para o Supabase local do container, não para o site publicado.';
    selo.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;padding:6px 12px;border-radius:999px;' +
      'background:#E3A600;color:#1d1d1d;font:600 12px Inter,system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25);pointer-events:none';
    document.body.appendChild(selo);
  });
}
