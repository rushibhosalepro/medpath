# MedPath: builds the TanStack Start app as a self-contained Node server.
# The Relate graph runs in the visitor's browser (WebAssembly), so the server only serves the app and the
# committed seed and layout files. No database, secrets or API keys are needed.

FROM oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile
COPY . .
# The default build targets Cloudflare Workers. Ask Nitro for a plain Node server instead.
ENV NITRO_PRESET=node-server
RUN bun scripts/compress-wasm.mjs
RUN bun run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8080
COPY --from=build /app/.output ./.output
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8080)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", ".output/server/index.mjs"]
