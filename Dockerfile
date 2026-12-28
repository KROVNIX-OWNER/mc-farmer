FROM node:22-alpine
WORKDIR /app
COPY package*.json prune_mindcraft.mjs ./
COPY patches ./patches
RUN npm install --omit=dev --ignore-scripts --no-audit --no-fund && npx patch-package || true && node prune_mindcraft.mjs && npm cache clean --force
COPY . .
EXPOSE 8080
CMD ["node", "--max-old-space-size=96", "main.js"]
