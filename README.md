# Happy Valley (Evergrove)

Game nông trại Cozy Farming + Adventure xây dựng bằng **Phaser 3 + React + TypeScript + NestJS + MongoDB** theo `Happy_Valley_Game_Plan.docx`.

## Cấu trúc Monorepo

- `docs/MVP_ARCHITECTURE.md` — Thiết kế kiến trúc, MongoDB collections, API contract & Event engine.
- `packages/shared` — Types, DTO, enum gameplay events và hàm tính toán thuần (`computeCropProgress`, `computeLevelProgress`).
- `packages/game-data` — Dữ liệu game dạng data-driven (JSON + Zod validation): cây trồng, vật phẩm, công trình, nhân vật, chương, nhiệm vụ và hội thoại Chapter 1.
- `apps/api` — Backend NestJS + Mongoose + `@nestjs/event-emitter`.
- `apps/web` — Frontend Vite + React 19 + Phaser 3 + Tailwind CSS + Zustand + TanStack Query.

## Chạy local

### 1. Cài dependencies
```bash
pnpm install
```

### 2. Khởi chạy MongoDB
- **Nếu dùng Docker:** `docker compose up -d` (tự bật MongoDB 7 Replica Set `rs0` hỗ trợ transaction đầy đủ).
- **Nếu dùng MongoDB cài sẵn trên Windows hoặc MongoDB Atlas:** tạo file `apps/api/.env` từ `apps/api/.env.example` và điền `MONGODB_URI`.

### 3. Chạy đồng thời API & Web
```bash
pnpm dev
```
- Web: `http://localhost:5173`
- API Health: `http://localhost:3001/api/health`
- Game Data Catalog: `http://localhost:3001/api/game-data/catalog`

### 4. Test & Build toàn bộ
```bash
pnpm test
pnpm build
```
