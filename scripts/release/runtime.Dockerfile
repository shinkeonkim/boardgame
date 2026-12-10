# 릴리스용 런타임 이미지: 빌드 컨텍스트 = out/<target> (plan.mjs 가 이미 번들해 둔 server.cjs + web/)
# 번들·테스트는 릴리스 워크플로가 한 번만 하고, 서브 프로젝트마다 이 얇은 이미지만 만든다.
# (루트 Dockerfile 은 로컬에서 한 서브 프로젝트를 처음부터 빌드할 때 그대로 쓴다 — 결과 이미지는 같다)
FROM node:22-alpine
ENV NODE_ENV=production PORT=8080 STATIC_DIR=/app/web
WORKDIR /app
COPY server.cjs ./server.cjs
COPY web ./web
USER node
EXPOSE 8080
CMD ["node", "server.cjs"]
