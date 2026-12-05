# Mockup Generator in a browser. Build: docker build -t mockup-generator .   Run: docker run -p 8080:8080 mockup-generator   Open: http://localhost:8080
# The 3D work runs in the visitor's browser; the container serves the app and prints tech pack PDFs with Chromium.
FROM node:22-bookworm-slim
LABEL org.opencontainers.image.title="Mockup Generator" org.opencontainers.image.licenses="AGPL-3.0-or-later"
RUN apt-get update && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY app ./app
COPY models/out ./models/out
COPY server.mjs LICENSE THIRD_PARTY_NOTICES.md ./
ENV HOST=0.0.0.0 PORT=8080 CHROME=/usr/bin/chromium CHROME_NO_SANDBOX=1
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:8080/api/garments').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.mjs"]
