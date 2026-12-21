# Plantilla HTTP (:80) para MyVestaCP — CrazyPP (crazypp.kendra.es)
# Copiar en: /usr/local/vesta/data/templates/web/nginx/crazypp.tpl

server {
    listen      %ip%:%proxy_port%;
    server_name %domain_idn% %alias_idn%;

    # Mantener renovaciones automáticas de Let's Encrypt
    location /.well-known/acme-challenge/ {
        root %docroot%;
    }

    location / {
        return 301 https://$host$request_uri;
    }

    include %home%/%user%/conf/web/nginx.%domain%.conf*;
}
