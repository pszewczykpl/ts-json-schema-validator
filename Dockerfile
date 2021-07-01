FROM node:14-alpine

WORKDIR /app

COPY package.json tsconfig.json ./
RUN npm install

COPY src ./src
COPY tests ./tests

RUN npm run build

CMD ["node", "dist/tests/run.js"]
