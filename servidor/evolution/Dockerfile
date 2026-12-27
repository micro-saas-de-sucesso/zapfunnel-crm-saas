FROM evoapicloud/evolution-api:v2.3.7
COPY complemento.mjs /tmp/complemento.mjs
RUN node /tmp/complemento.mjs /evolution/dist/main.js /evolution/dist/main.mjs && node --check /evolution/dist/main.js && rm /tmp/complemento.mjs
