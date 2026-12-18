# Organograma PICAPS — aplicação web em container (leve: nginx servindo os arquivos do app).
# Os dados ficam no Supabase; por padrão usa o mesmo banco do site publicado (config.js).
# Para apontar para outro banco (ex.: o de testes), passe SUPABASE_URL e SUPABASE_ANON_KEY.
FROM nginx:1.27-alpine

LABEL org.opencontainers.image.title="Organograma PICAPS" \
      org.opencontainers.image.description="Organograma, linhas de atuação, equipes, projetos e produtos do PICAPS (Fiocruz Brasília)" \
      org.opencontainers.image.source="https://github.com/Jefersonunb/organograma"

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/40-config-supabase.sh /docker-entrypoint.d/40-config-supabase.sh
COPY index.html config.js sw.js manifest.webmanifest /usr/share/nginx/html/
COPY css/ /usr/share/nginx/html/css/
COPY js/ /usr/share/nginx/html/js/
COPY assets/ /usr/share/nginx/html/assets/
COPY data/ /usr/share/nginx/html/data/
RUN chmod +x /docker-entrypoint.d/40-config-supabase.sh

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q --spider http://127.0.0.1/ || exit 1
