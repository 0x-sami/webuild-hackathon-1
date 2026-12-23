FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --include=dev
COPY . .
RUN npm run build

# The server only uses what comes with Node, so no packages are installed here.
FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0
COPY package.json ./
COPY assistant ./assistant
COPY server ./server
COPY --from=build /app/dist ./dist
CMD ["node", "server/index.js"]
