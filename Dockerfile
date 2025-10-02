FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --production

COPY . .

ENV NODE_ENV=production

CMD ["node", "src/api.js"]
# When running worker container override CMD to `node src/worker.js` in docker-compose
