FROM public.ecr.aws/docker/library/node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && mkdir /data /backups && chown node:node /data /backups
COPY server.js ./
COPY public public
COPY lib lib
COPY ops ops
ENV HOST=0.0.0.0 DK_DB=/data/app.sqlite
USER node
HEALTHCHECK --interval=10s --timeout=4s --retries=5 CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1))"
CMD ["node","server.js"]
