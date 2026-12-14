# Servidor autoritativo de DOMO en un contenedor (Fly.io u otro proveedor con región en Sudamérica).
# Solo el servidor: la página se publica en Vercel con VITE_SERVIDOR apuntando aquí.
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY shared ./shared
ENV NODE_ENV=production PUERTO=8080 DOMMO_DATOS=/datos/dommo.json
EXPOSE 8080
CMD ["node", "server/servidor.js"]
