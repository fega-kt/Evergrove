# Happy Valley (Evergrove)

Game nông trại **Cozy 2.5D Isometric Farming + Adventure** xây dựng bằng **Phaser 3 + React 19 + TypeScript + NestJS + MongoDB** theo tài liệu thiết kế `Happy_Valley_Game_Plan.docx`.

---

## Tính năng đã hoàn thiện (Full Phase 1 – Phase 5 · Chapter 1 – Chapter 5)

- **Thế giới Isometric 2.5D sống động (`Phaser 3`):**
  - Hệ tọa độ isometric (`128×64`), depth-sorting động theo chiều sâu, kéo chuột phải pan camera, cuộn zoom.
  - Bộ sprite minh họa 2.5D đồng bộ: nhân vật người chơi (tự bước tới ô đất kèm hiệu ứng hạt), **Bác Henry**, **Mia**, **Thợ rèn Jack**, **Luna**, căn nhà cũ/đã sửa (có khói ống khói), Chuồng trại chăn nuôi, Gà mái, Bò sữa, Quầy chợ của Mia, Cầu gỗ rừng, Hồ câu cá, cây táo cổ thụ và Cổng vào làng.
  - 8 loại cây trồng có hình chín 2.5D riêng biệt: **Lúa mì, Cà rốt, Khoai tây, Cà chua, Ngô ngọt, Dâu tây, Hoa oải hương, Việt quất rừng**.
  - Hiệu ứng âm thanh ấm cúng (Web Audio API) cho gieo hạt, thu hoạch, dọn cỏ, mua bán, hái thảo mộc & câu cá (kèm nút bật/tắt trên HUD).
- **Tài khoản & Lưu tiến trình (`MongoDB` + `JWT`):**
  - **Chơi ngay (Guest)** 1 chạm vào thẳng trang trại; hỗ trợ **Đăng ký / Đăng nhập email** và **Liên kết tài khoản khách** để giữ tiến trình sang thiết bị khác (mật khẩu hash bằng `scrypt`).
- **Core Loop Nông trại & Kinh tế (Server-Authoritative):**
  - 12 ô đất: dọn cỏ (`+1 Gỗ, +1 Đá, +5 XP`) → gieo hạt → đếm giờ theo đồng hồ server → thu hoạch bảo vệ chống double-harvest bằng atomic `findOneAndUpdate`.
  - **Kho đồ** phân loại (Hạt giống, Nông sản, Trứng & Sữa, Vật liệu) và **Quầy hàng của Mia** (mua/bán bảo vệ bằng `X-Idempotency-Key`).
- **Chăn nuôi 2.5D & Bảng đơn hàng của Mia:**
  - Dựng **Chuồng trại chăn nuôi** (tối đa 4 vật nuôi): nuôi **Gà mái** (ăn Lúa mì → Trứng gà tươi) và **Bò sữa** (ăn Cà rốt → Sữa bò tươi), chống thu hoạch trùng.
  - **Bảng đơn hàng** 3 ô tự động sinh theo cấp độ & công trình đã mở, thưởng vàng cao hơn bán lẻ (~1.4×), XP và điểm thân thiết NPC.
- **Cốt truyện, Nhiệm vụ & Quan hệ NPC (Data-Driven):**
  - **30 nhiệm vụ** chuẩn hóa JSON + Zod (`Q001`–`Q030` xuyên suốt Chapter 1 đến Chapter 5), Quest Engine cập nhật tiến độ theo sự kiện gameplay, nhận thưởng chống nhận lặp.
  - **Hội thoại động** theo nhiệm vụ/cột mốc, biểu tượng `!`/`?` trên đầu NPC, thanh tim thân thiết (5 cấp) và **Tặng quà ♥** cho Bác Henry, Mia, Jack và Luna.
  - **Khôi phục công trình:** Sửa Căn nhà trang trại, dựng Chuồng trại, khôi phục Quầy chợ của Mia, sửa **Cây cầu gỗ phía Đông** mở Hồ câu cá.
- **Khu rừng bí ẩn, Câu cá & Sổ tay thực vật (Chapter 3):**
  - **3 điểm hái thảo mộc rừng** (Nấm hương rừng, Dương xỉ bạc, Thảo mộc ánh vàng, Lan ánh trăng) với cooldown đồng bộ server.
  - **Hồ câu cá phía Đông** mở khóa sau khi sửa Cầu gỗ với 4 loài cá (Cá chép suối, Cá hồi bạc, Cá rô ngọc bích, Cá Koi ánh vàng).
  - **Sổ tay Thực vật & Sinh vật hồ của Luna** ghi nhận khám phá lần đầu (+XP thưởng).

- **Vùng núi phía Bắc, Lò rèn Jack & Chế tác (Chapter 4):**
  - **Mỏ phía Bắc** với 3 mạch khoáng sản (Quặng đồng, Quặng sắt, Quặng bạc, Pha lê núi Bắc) có cooldown server-side.
  - **Lò rèn Jack** nâng cấp nông cụ (Gỗ → Đồng +15% tốc độ/10% x2 → Bạc Pha Lê +30% tốc độ/25% x2) và **Xưởng chế tác** 5 công thức thủ công giá trị cao.
- **Lễ hội Mùa màng, Trang trí, Thành tựu & Hậu truyện (Chapter 5):**
  - **Trang trí 2.5D trực tiếp trên bản đồ** (Đèn lồng lễ hội, Cổng hoa mùa màng, Đài phun nước thung lũng, Cối xay gió mini) và dự án cộng đồng **Quảng trường Lễ hội Mùa màng**.
  - **8 Thành tựu** theo chỉ số thực tế và **3 Nhiệm vụ Hàng ngày** tự làm mới mỗi ngày.
- **VIP Auto-Cày (Quản lý theo bảng `player_features` trên MongoDB):**
  - Nút bật/tắt `⚡ Auto-Cày` trên HUD chỉ hiển thị cho các `playerId` có bản ghi `{ playerId, featureKey: "AUTO_FARM", enabled: true }` trong collection `player_features`, chặn `403` phía server với user thường. Hỗ trợ lệnh CLI `pnpm --filter @happy-valley/api feature:grant|revoke|list`.

---

## Tech Stack & Cấu trúc Monorepo

| Lớp | Công nghệ |
|---|---|
| **Monorepo** | `pnpm` workspaces + TypeScript 5.8 + `tsup` (dual CJS/ESM) |
| **Frontend (`apps/web`)** | Vite 6 + React 19 + Phaser 3 + Tailwind CSS v4 + Zustand + TanStack Query |
| **Backend (`apps/api`)** | NestJS 11 + Mongoose 8 + `@nestjs/jwt` + `@nestjs/event-emitter` |
| **Database** | MongoDB 7 (MongoDB Atlas hoặc Docker Replica Set `rs0`) |
| **Data-Driven (`packages/game-data`)** | JSON configs + Zod schema validation + kiểm tra toàn vẹn tham chiếu |

```text
Evergrove/
├── docs/MVP_ARCHITECTURE.md     # Tài liệu kiến trúc, MongoDB collections & API contract
├── docker-compose.yml           # MongoDB 7 Replica Set (rs0) cho môi trường Docker local
├── packages/
│   ├── shared/                  # DTOs, GameplayEventType, computeCropProgress, computeLevelProgress
│   └── game-data/               # items, crops, animals, buildings, levels, story/ (Chapters 1–2)
└── apps/
    ├── api/                     # NestJS API + Mongoose schemas + E2E test suite
    └── web/                     # React UI overlay + Phaser 3 Isometric 2.5D scenes & sprites
```

---

## Nhóm API chính (`/api`)

| Phân hệ | Endpoints |
|---|---|
| **Hệ thống** | `GET /api/health`, `GET /api/game-data/catalog` |
| **Tài khoản** | `POST /api/auth/guest`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/link-account` |
| **Trạng thái** | `GET /api/game/state` |
| **Nông trại** | `POST /api/farm/plots/:plotIndex/{clear\|plant\|harvest}` |
| **Cửa hàng** | `POST /api/shop/buy`, `POST /api/shop/sell` |
| **Cốt truyện & Quest** | `POST /api/quests/:questId/claim`, `POST /api/story/dialogues/:npcId` |
| **Công trình** | `POST /api/world/buildings/:buildingId/repair` |
| **Chăn nuôi** | `POST /api/livestock/buy`, `POST /api/livestock/:slotIndex/{feed\|collect}` |
| **Đơn hàng** | `POST /api/orders/:slotIndex/{deliver\|refresh}` |
| **Quan hệ NPC** | `POST /api/relationships/:npcId/gift` |
| **Khu rừng & Hồ cá** | `POST /api/forest/spots/:spotIndex/forage`, `POST /api/forest/fish` |
| **Mỏ, Lò rèn & Chế tác** | `POST /api/mountain/mine/:nodeIndex`, `POST /api/mountain/craft`, `POST /api/mountain/tools/upgrade` |
| **Lễ hội, Trang trí & Ngày** | `POST /api/festival/decorations/:id/toggle`, `POST /api/festival/achievements/:id/claim`, `POST /api/festival/daily/:id/claim` |
| **VIP Auto-Cày** | `POST /api/game/auto-farm-run` *(quản lý theo `playerId` trong collection `player_features`)* |

---

## Hướng dẫn chạy local

### Yêu cầu
- Node.js `>= 20` (đã kiểm chứng trên Node 24)
- `pnpm` `>= 10`
- MongoDB (MongoDB Atlas, MongoDB cài local, hoặc Docker)

### 1. Cài dependencies
```bash
pnpm install
```

### 2. Cấu hình biến môi trường Backend
Tạo file `apps/api/.env` từ mẫu [apps/api/.env.example](apps/api/.env.example) *(file `.env` đã nằm trong `.gitignore`, không commit lên Git)*:

```env
PORT=3001
CORS_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/evergrove
JWT_SECRET=<tao-chuoi-bi-mat-ngau-nhien-64-ky-tu>
JWT_EXPIRES_SEC=604800
```

> **Tùy chọn Docker:** chạy `docker compose up -d` để bật MongoDB 7 Replica Set `rs0` tại `localhost:27017`.  
> **MongoDB Atlas:** dán chuỗi `mongodb+srv://.../<ten-db>?retryWrites=true&w=majority` vào `MONGODB_URI` (backend đã tích hợp sẵn fallback DNS cho lỗi SRV trên Windows/Node).

### 3. Chạy đồng thời API & Web
```bash
pnpm dev
```
- **Web Game (2.5D):** http://localhost:5173/
- **API Health:** http://localhost:3001/api/health
- **Game Data Catalog:** http://localhost:3001/api/game-data/catalog

### 4. Kiểm thử & Build
```bash
# Unit test cho packages/shared và packages/game-data
pnpm test

# E2E test cho NestJS API (chạy trên DB test cục bộ tách biệt, không chạm DB thật)
pnpm --filter @happy-valley/api test:e2e

# Typecheck & Build toàn bộ monorepo
pnpm typecheck
pnpm build
```
