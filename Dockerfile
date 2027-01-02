FROM nginxinc/nginx-unprivileged:1.31.7-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html style.css data.js roads.js sim.js ui.js /usr/share/nginx/html/
