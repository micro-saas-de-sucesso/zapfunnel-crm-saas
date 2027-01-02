# Imagem fina: o programa já vem compilado do Mac.
FROM node:22-alpine
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --chown=root:root app/ ./
USER node
CMD ["node", "server.js"]
