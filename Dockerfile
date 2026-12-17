FROM node:24-alpine

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages ./packages
COPY apps ./apps

RUN npm ci && npm run build

ENV NODE_ENV=production
ENV PORT=8080
ENV MAX_PLAYERS=4

EXPOSE 8080

CMD ["npm", "start"]
