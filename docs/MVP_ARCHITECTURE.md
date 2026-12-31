# Happy Valley — Kiến trúc kỹ thuật bản MVP

> Tài liệu triển khai kỹ thuật dựa trên `Happy_Valley_Game_Plan.docx` (v1.0), áp dụng cho **Chặng 1–4 (MVP: Chapter 1 hoàn chỉnh + khung Chapter 2)**.

---

## 1. Kiến trúc tổng thể & Phân tách trách nhiệm

```text
┌──────────────────────────────────────────────────────────────┐
│                 apps/web (Vite + React + TS)                 │
│  ┌──────────────────────┐       ┌─────────────────────────┐  │
│  │  React UI Overlay    │◄─────►│  Zustand Store          │  │
│  │  HUD, Kho, Shop,     │       │  (Single Source of      │  │
│  │  Hội thoại, Quests   │       │   Truth + API sync)     │  │
│  └──────────────────────┘       └───────────┬─────────────┘  │
│                                             │ Typed EventBus │
│                                 ┌───────────▼─────────────┐  │
│                                 │  Phaser 3 Canvas        │  │
│                                 │  Map 2D 32x32, Plots,   │  │
│                                 │  Crops, NPCs, Buildings │  │
│                                 └─────────────────────────┘  │
└──────────────────────────────┬───────────────────────────────┘
                               │ REST API (JSON + JWT + X-Idempotency-Key)
┌──────────────────────────────▼───────────────────────────────┐
│               apps/api (NestJS + TypeScript)                 │
│  Auth · Farm · Inventory · Shop · Story/Quest · Reward ·     │
│  WorldState · EventEmitter2 (Gameplay Events)                │
└──────────────────────────────┬───────────────────────────────┘
                               │ Mongoose (Replica Set Transaction + CAS)
┌──────────────────────────────▼───────────────────────────────┐
│               MongoDB 7 (Replica Set rs0 / Atlas)            │
│  players · farm_plots · player_items · player_quests ·       │
│  idempotency_keys                                            │
└──────────────────────────────────────────────────────────────┘
          ▲                                        ▲
          └─────── packages/shared & packages/game-data ───────┘
                  (Types, DTOs, Pure Helpers, JSON + Zod)
```

### Nguyên tắc bắt buộc
1. **Server-Authoritative:** Mọi mốc thời gian sinh trưởng (`plantedAt`, `harvestableAt`), vàng, XP, level, kho đồ, tiến độ quest và cấp thưởng đều do NestJS quyết định và lưu MongoDB.
2. **Không dùng cron/interval trên server để đếm cây lớn:** Server chỉ lưu timestamp `harvestableAt`. Client tự tính tiến độ hình ảnh (stage 0 → 3) dựa trên đồng hồ đã hiệu chỉnh với `serverTime`.
3. **Ranh giới Phaser ↔ React:**
   - **Phaser 3** chỉ render bản đồ **Isometric 2.5D** (`128×64` diamond tile + depth sorting), animation cây/nhân vật/NPC, đổi diện mạo thế giới (`worldState`) và phát sự kiện click tile/NPC qua `GameEventBus`. Không gọi HTTP API trực tiếp từ Phaser.
   - **React** lo toàn bộ HUD, Kho đồ, Cửa hàng, Hội thoại, Quest Log và điều phối gọi API + cập nhật Zustand Store. Khi có Modal React mở, gửi tín hiệu khóa input xuống Phaser canvas.
4. **Data-Driven (`packages/game-data`):** Toàn bộ `crops`, `items`, `buildings`, `levels`, `story/chapters`, `story/quests`, `story/dialogues`, `story/characters` tách khỏi code gameplay và được validate bằng **Zod** lúc khởi động/test.

---

## 2. Thiết kế MongoDB Collections

### 2.1 `players`
Lưu hồ sơ người chơi, tài nguyên cơ bản và trạng thái thế giới để đồng bộ đa thiết bị.

| Trường | Kiểu | Mô tả |
|---|---|---|
| `_id` | `ObjectId` | ID người chơi |
| `username` | `string` (unique) | Tên hiển thị / định danh đăng nhập |
| `email` | `string?` (unique, sparse) | Dùng khi người chơi gắn tài khoản lâu dài |
| `passwordHash` | `string?` | Hash mật khẩu (bỏ trống nếu đang ở chế độ Guest) |
| `isGuest` | `boolean` | `true` với tài khoản "Chơi ngay" |
| `gold` | `number` | Số vàng hiện tại (mặc định `50`) |
| `xp` | `number` | Tổng điểm kinh nghiệm |
| `level` | `number` | Cấp độ hiện tại (tính từ `xp` theo `levels.json`) |
| `worldState` | `object` | `{ houseRepaired, villageUnlocked, marketRestored, unlockedZones: string[], flags: Record<string, boolean> }` |
| `createdAt / updatedAt` | `Date` | Timestamps tự động |

### 2.2 `farm_plots`
Mỗi ô đất trên trang trại là 1 document độc lập để khóa/cập nhật nguyên tử từng ô.

| Trường | Kiểu | Mô tả |
|---|---|---|
| `playerId` | `ObjectId` | Tham chiếu `players._id` |
| `plotIndex` | `number` | Chỉ số ô đất `0..11` (MVP mở 12 ô khu ruộng đầu) |
| `x`, `y` | `number` | Tọa độ lưới trên map |
| `state` | `'WEEDS' \| 'EMPTY' \| 'GROWING'` | Trạng thái ô đất |
| `cropId` | `string \| null` | ID cây đang trồng (từ `crops.json`) |
| `plantedAt` | `Date \| null` | Thời điểm gieo hạt (giờ server) |
| `harvestableAt` | `Date \| null` | Thời điểm được phép thu hoạch |

- **Unique Index:** `{ playerId: 1, plotIndex: 1 }`

### 2.3 `player_items`
Tách kho đồ thành collection riêng để trừ/cộng nguyên tử bằng điều kiện `quantity >= amount`.

| Trường | Kiểu | Mô tả |
|---|---|---|
| `playerId` | `ObjectId` | Tham chiếu `players._id` |
| `itemId` | `string` | ID vật phẩm (hạt giống, nông sản, gỗ, đá...) |
| `quantity` | `number` | Số lượng (`>= 0`) |

- **Unique Index:** `{ playerId: 1, itemId: 1 }`

### 2.4 `player_quests`
Lưu trạng thái và tiến độ từng nhiệm vụ theo người chơi.

| Trường | Kiểu | Mô tả |
|---|---|---|
| `playerId` | `ObjectId` | Tham chiếu `players._id` |
| `questId` | `string` | ID quest (VD: `quest_001`) |
| `chapterId` | `string` | ID chương (VD: `chapter_01`) |
| `status` | `'ACTIVE' \| 'COMPLETED' \| 'CLAIMED'` | Trạng thái nhiệm vụ |
| `progress` | `Record<string, number>` | Tiến độ theo từng objective key (VD: `{ "CLEAR_PLOT:*": 3, "HARVEST:wheat": 5 }`) |
| `completedAt` | `Date \| null` | Thời điểm hoàn thành mục tiêu |
| `claimedAt` | `Date \| null` | Thời điểm nhận thưởng (chặn nhận lần 2) |

- **Unique Index:** `{ playerId: 1, questId: 1 }`

### 2.5 `idempotency_keys`
Chặn xử lý lặp khi mạng chập chờn hoặc người chơi bấm liên tiếp.

| Trường | Kiểu | Mô tả |
|---|---|---|
| `playerId` | `ObjectId` | Người gửi request |
| `key` | `string` | Giá trị từ header `X-Idempotency-Key` |
| `endpoint` | `string` | Route đã gọi |
| `statusCode` | `number` | HTTP status trả về lần đầu |
| `responseBody` | `Mixed` | Payload đã lưu để trả lại nguyên vẹn khi retry |
| `createdAt` | `Date` | **TTL Index 24 giờ (`86400s`)** |

- **Unique Index:** `{ playerId: 1, key: 1 }`

### Chiến lược chống race condition & cộng trùng trên MongoDB
1. **Atomic CAS (`findOneAndUpdate`):**
   - Thu hoạch: chỉ match `{ playerId, plotIndex, state: 'GROWING', harvestableAt: { $lte: now } }` → đổi sang `EMPTY`. Request trùng đồng thời trả về `null` và bị từ chối với `409 Conflict`.
   - Nhận thưởng quest: chỉ match `{ playerId, questId, status: 'COMPLETED' }` → đổi sang `CLAIMED`.
   - Trừ kho / trừ vàng: chỉ match `{ playerId, itemId, quantity: { $gte: qty } }` với `$inc: { quantity: -qty }`.
2. **Multi-document Transaction:** Bọc các bước thay đổi nhiều collection (ví dụ thu hoạch → cập nhật ô đất + cộng kho + cộng XP + cập nhật quest) trong `ClientSession` trên Replica Set `rs0` (Docker local hoặc MongoDB Atlas).

---

## 3. API Contract (REST v1 — MVP)

Prefix chung: `/api`

### Hệ thống & Dữ liệu tĩnh
- `GET /api/health` — Kiểm tra trạng thái API, thời gian server (`serverTime`), kết nối MongoDB.
- `GET /api/game-data/catalog` — Trả về toàn bộ cấu hình tĩnh đã validate (`crops`, `items`, `buildings`, `levels`, `chapters`, `characters`).

### Tài khoản & Trạng thái ban đầu (Chặng 3)
- `POST /api/auth/guest` — Tạo tài khoản khách, khởi tạo 12 ô đất (3 ô cỏ dại + 9 ô sẵn sàng/khóa nhẹ theo tutorial), cấp 5 hạt lúa mì, kích hoạt `quest_001`, trả JWT.
- `POST /api/auth/register` — Đăng ký bằng email + mật khẩu (hoặc nâng cấp từ tài khoản guest).
- `POST /api/auth/login` — Đăng nhập lấy JWT trên thiết bị khác.
- `GET /api/game/state` — Tải snapshot đầy đủ: `{ player, plots, inventory, quests, serverTime }`.

### Nông trại — Core Loop (Chặng 3)
- `POST /api/farm/plots/:plotIndex/clear` — Dọn cỏ ô đất (`WEEDS` → `EMPTY`), rớt gỗ/đá ngẫu nhiên nhẹ, bắn event `CLEAR_PLOT` & `COLLECT`.
- `POST /api/farm/plots/:plotIndex/plant` — Body `{ cropId }`. Trừ 1 hạt giống, set `GROWING` + `harvestableAt`, bắn event `PLANT`.
- `POST /api/farm/plots/:plotIndex/harvest` — Xác thực `now >= harvestableAt`, reset `EMPTY`, cộng nông sản + XP + xét lên cấp, bắn event `HARVEST`.

### Kinh tế — Cửa hàng (Chặng 3)
- `POST /api/shop/buy` *(hỗ trợ `X-Idempotency-Key`)* — Body `{ itemId, quantity }`. Trừ vàng, cộng kho, bắn event `BUY`.
- `POST /api/shop/sell` *(hỗ trợ `X-Idempotency-Key`)* — Body `{ itemId, quantity }`. Trừ kho, cộng vàng, bắn event `SELL`.

### Cốt truyện, Quest & Thế giới (Chặng 4)
- `GET /api/story/dialogues/:npcId` — Lấy danh sách hội thoại phù hợp trạng thái quest/world hiện tại của người chơi.
- `POST /api/quests/:questId/claim` *(bắt buộc `X-Idempotency-Key`)* — Cấp thưởng qua `RewardService`, mở quest kế tiếp (`nextQuestIds`) và mở khóa tính năng nếu có.
- `POST /api/world/buildings/:buildingId/repair` *(bắt buộc `X-Idempotency-Key`)* — Kiểm tra vật liệu (gỗ, đá, vàng), cập nhật `worldState` (VD: `houseRepaired: true`), bắn event `REPAIR`.

---

## 4. Gameplay Event Engine & Data-Driven Story

### Danh sách Event chuẩn (`GameplayEventType`)
`CLEAR_PLOT` · `PLANT` · `HARVEST` · `SELL` · `BUY` · `COLLECT` · `REPAIR` · `TALK_NPC` · `CRAFT`

### Luồng xử lý Quest
1. Service nghiệp vụ (ví dụ `FarmService.harvest`) hoàn tất ghi DB và tạo event `{ type: 'HARVEST', targetId: 'wheat', quantity: 1 }`.
2. `QuestEngineService` lọc các `player_quests` đang ở trạng thái `ACTIVE` có objective khớp `type` và `targetId` (hoặc wildcard `any_crop` / `*`).
3. Cộng dồn tiến độ (cap tại `objective.quantity`), nếu tất cả objective đều đạt → chuyển `status = 'COMPLETED'`.
4. Trả kèm các quest vừa thay đổi trong response để Frontend cập nhật ngay UI + hiệu ứng thông báo mà không cần polling.

### Dữ liệu Chapter 1 đã chuẩn hóa trong `packages/game-data`
- **6 loại cây trồng:** Lúa mì (`wheat`), Cà rốt (`carrot`), Khoai tây (`potato`), Cà chua (`tomato`), Ngô (`corn`), Dâu tây (`strawberry`).
- **Vật liệu:** Gỗ (`wood`), Đá (`stone`).
- **Nhân vật:** Bác Henry (`henry`), Mia (`mia`), cùng hồ sơ nền cho Jack (`jack`) và Luna (`luna`).
- **Chuỗi nhiệm vụ khởi đầu:** `quest_001` (Khởi đầu mới) → `quest_002` (Bữa ăn đầu tiên) → `quest_003` (Mở cửa căn nhà) → `quest_004` (Quầy hàng của Mia), kèm khung `chapter_02`.

---

## 5. Cấu trúc Monorepo

```text
Evergrove/
├── docker-compose.yml            # MongoDB 7 Replica Set (rs0) cho local dev
├── pnpm-workspace.yaml
├── package.json
├── docs/
│   └── MVP_ARCHITECTURE.md
├── packages/
│   ├── shared/                   # Types, DTOs, Event contracts, pure math helpers
│   └── game-data/                # JSON configs + Zod schemas (crops, items, story/)
└── apps/
    ├── api/                      # NestJS + Mongoose + EventEmitter2
    └── web/                      # Vite + React 19 + Phaser 3 + Tailwind + Zustand
```
