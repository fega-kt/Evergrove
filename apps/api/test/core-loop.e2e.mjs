import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import mongoose from 'mongoose';
import { AppModule } from '../dist/app.module.js';

const TEST_DB_URI =
  process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/happy_valley_e2e_test';

// Force NestJS ConfigModule / MongooseModule to use isolated local test DB
process.env.MONGODB_URI = TEST_DB_URI;
process.env.JWT_SECRET = 'e2e-test-jwt-secret';

let app;
let baseUrl;
let directConn;

async function api(path, { method = 'GET', token, body, idempotencyKey } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idempotencyKey) headers['X-Idempotency-Key'] = idempotencyKey;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

test.before(async () => {
  directConn = await mongoose.createConnection(TEST_DB_URI).asPromise();
  await directConn.dropDatabase();

  app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.listen(0);
  const address = app.getHttpServer().address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

test.after(async () => {
  if (app) await app.close();
  if (directConn) {
    await directConn.dropDatabase();
    await directConn.close();
  }
});

test('Core Loop E2E: Guest auth, concurrent clear/harvest protection, idempotent shop & account linking', async () => {
  // 1. Guest login initializes starter farm
  const guest = await api('/api/auth/guest', { method: 'POST' });
  assert.equal(guest.status, 201);
  const token = guest.data.accessToken;
  const playerId = guest.data.snapshot.player.id;
  assert.ok(token);
  assert.equal(guest.data.snapshot.player.gold, 50);
  assert.equal(guest.data.snapshot.plots.length, 12);
  assert.equal(
    guest.data.snapshot.inventory.find((i) => i.itemId === 'seed_wheat')?.quantity,
    6,
  );

  // 2. Concurrent double-clear on plot 0 -> exactly 1 succeeds, 1 conflicts
  const [clearA, clearB] = await Promise.all([
    api('/api/farm/plots/0/clear', { method: 'POST', token }),
    api('/api/farm/plots/0/clear', { method: 'POST', token }),
  ]);
  const clearStatuses = [clearA.status, clearB.status].sort();
  assert.deepEqual(clearStatuses, [200, 409]);

  // 3. Plant wheat on EMPTY plot 5, verify early harvest is rejected
  const planted = await api('/api/farm/plots/5/plant', {
    method: 'POST',
    token,
    body: { cropId: 'wheat' },
  });
  assert.equal(planted.status, 200);
  assert.equal(planted.data.plot.state, 'GROWING');
  assert.equal(
    planted.data.inventory.find((i) => i.itemId === 'seed_wheat')?.quantity,
    5,
  );

  const earlyHarvest = await api('/api/farm/plots/5/harvest', {
    method: 'POST',
    token,
  });
  assert.equal(earlyHarvest.status, 400);

  // 4. Fast-forward harvestableAt in DB and fire 3 concurrent harvest requests -> ONLY 1 succeeds!
  await directConn.collection('farm_plots').updateOne(
    { playerId: new mongoose.Types.ObjectId(playerId), plotIndex: 5 },
    { $set: { harvestableAt: new Date(Date.now() - 2000) } },
  );

  const harvestResults = await Promise.all([
    api('/api/farm/plots/5/harvest', { method: 'POST', token }),
    api('/api/farm/plots/5/harvest', { method: 'POST', token }),
    api('/api/farm/plots/5/harvest', { method: 'POST', token }),
  ]);
  const harvestStatuses = harvestResults.map((r) => r.status).sort();
  assert.deepEqual(harvestStatuses, [200, 409, 409]);

  const afterHarvestState = await api('/api/game/state', { token });
  assert.equal(afterHarvestState.status, 200);
  assert.equal(
    afterHarvestState.data.inventory.find((i) => i.itemId === 'wheat')?.quantity,
    1,
  );
  assert.equal(afterHarvestState.data.player.xp, 15); // 5 (clear) + 10 (wheat harvest)

  // 5. Shop overdraft rejected
  const overdraft = await api('/api/shop/buy', {
    method: 'POST',
    token,
    body: { itemId: 'seed_wheat', quantity: 99 },
    idempotencyKey: 'buy-overdraft-1',
  });
  assert.equal(overdraft.status, 400);

  // 6. Shop buy with same X-Idempotency-Key twice -> charged ONLY ONCE
  const buy1 = await api('/api/shop/buy', {
    method: 'POST',
    token,
    body: { itemId: 'seed_wheat', quantity: 2 },
    idempotencyKey: 'buy-wheat-idem-1',
  });
  assert.equal(buy1.status, 200);
  assert.equal(buy1.data.player.gold, 30);

  const buyReplay = await api('/api/shop/buy', {
    method: 'POST',
    token,
    body: { itemId: 'seed_wheat', quantity: 2 },
    idempotencyKey: 'buy-wheat-idem-1',
  });
  assert.equal(buyReplay.status, 200);
  assert.equal(buyReplay.data.player.gold, 30);

  const stateAfterReplay = await api('/api/game/state', { token });
  assert.equal(stateAfterReplay.data.player.gold, 30);
  assert.equal(
    stateAfterReplay.data.inventory.find((i) => i.itemId === 'seed_wheat')?.quantity,
    7,
  );

  // 7. Sell 1 wheat -> +22G (30 -> 52G)
  const sell = await api('/api/shop/sell', {
    method: 'POST',
    token,
    body: { itemId: 'wheat', quantity: 1 },
    idempotencyKey: 'sell-wheat-1',
  });
  assert.equal(sell.status, 200);
  assert.equal(sell.data.player.gold, 52);

  // 8. Link guest account & log in again -> all progress preserved
  const linked = await api('/api/auth/link-account', {
    method: 'POST',
    token,
    body: {
      username: 'TesterValley',
      email: 'tester@happyvalley.dev',
      password: 'password123',
    },
  });
  assert.equal(linked.status, 200);
  assert.equal(linked.data.snapshot.player.isGuest, false);

  const loggedIn = await api('/api/auth/login', {
    method: 'POST',
    body: {
      email: 'tester@happyvalley.dev',
      password: 'password123',
    },
  });
  assert.equal(loggedIn.status, 200);
  assert.equal(loggedIn.data.snapshot.player.username, 'TesterValley');
  assert.equal(loggedIn.data.snapshot.player.gold, 52);
  assert.equal(loggedIn.data.snapshot.player.xp, 15);
});

test('Story, Quest Engine, Reward Idempotency & Farmhouse Repair E2E', async () => {
  const guest = await api('/api/auth/guest', { method: 'POST' });
  assert.equal(guest.status, 201);
  const token = guest.data.accessToken;
  const playerId = guest.data.snapshot.player.id;

  // Complete Q001: Clear 3 weeds (plots 0, 1, 2), plant 5 wheat (plots 5..9), harvest 5 wheat
  for (const idx of [0, 1, 2]) {
    const res = await api(`/api/farm/plots/${idx}/clear`, { method: 'POST', token });
    assert.equal(res.status, 200);
  }
  for (const idx of [5, 6, 7, 8, 9]) {
    const res = await api(`/api/farm/plots/${idx}/plant`, {
      method: 'POST',
      token,
      body: { cropId: 'wheat' },
    });
    assert.equal(res.status, 200);
  }

  // Fast-forward plots 5..9 so they are ready
  await directConn.collection('farm_plots').updateMany(
    { playerId: new mongoose.Types.ObjectId(playerId), plotIndex: { $in: [5, 6, 7, 8, 9] } },
    { $set: { harvestableAt: new Date(Date.now() - 2000) } },
  );

  let lastHarvest;
  for (const idx of [5, 6, 7, 8, 9]) {
    lastHarvest = await api(`/api/farm/plots/${idx}/harvest`, { method: 'POST', token });
    assert.equal(lastHarvest.status, 200);
  }

  const q1 = lastHarvest.data.quests.find((q) => q.questId === 'quest_001');
  assert.equal(q1.status, 'COMPLETED');

  // Fire 3 concurrent claims for Q001 without idempotency key -> ONLY 1 succeeds (atomic CAS)!
  const claimTries = await Promise.all([
    api('/api/quests/quest_001/claim', { method: 'POST', token }),
    api('/api/quests/quest_001/claim', { method: 'POST', token }),
    api('/api/quests/quest_001/claim', { method: 'POST', token }),
  ]);
  assert.deepEqual(claimTries.map((r) => r.status).sort(), [200, 409, 409]);

  const winningClaim = claimTries.find((r) => r.status === 200);
  assert.equal(winningClaim.data.player.gold, 150); // 50 + 100
  assert.equal(
    winningClaim.data.inventory.find((i) => i.itemId === 'seed_carrot')?.quantity,
    3,
  );
  assert.deepEqual(winningClaim.data.unlockedQuestIds.sort(), ['quest_002', 'quest_005']);

  // Clear remaining 2 weeds (plots 3, 4) and talk to Henry -> completes Q005 (TALK_NPC + CLEAR_PLOT x5)
  for (const idx of [3, 4]) {
    const res = await api(`/api/farm/plots/${idx}/clear`, { method: 'POST', token });
    assert.equal(res.status, 200);
  }

  const talkHenry = await api('/api/story/dialogues/henry', { method: 'POST', token });
  assert.equal(talkHenry.status, 200);
  assert.equal(talkHenry.data.dialogueId, 'dlg_henry_carrot'); // Matches active STORY quest_002!
  const q5 = talkHenry.data.quests.find((q) => q.questId === 'quest_005');
  assert.equal(q5.status, 'COMPLETED');

  // Claim Q005 twice with the SAME X-Idempotency-Key -> rewarded ONLY ONCE (+60G -> 210G)
  const claimQ5First = await api('/api/quests/quest_005/claim', {
    method: 'POST',
    token,
    idempotencyKey: 'claim-q005-idem',
  });
  const claimQ5Replay = await api('/api/quests/quest_005/claim', {
    method: 'POST',
    token,
    idempotencyKey: 'claim-q005-idem',
  });
  assert.equal(claimQ5First.status, 200);
  assert.equal(claimQ5Replay.status, 200);
  assert.equal(claimQ5First.data.player.gold, 210);
  assert.equal(claimQ5Replay.data.player.gold, 210);

  // Repair farmhouse (needs 80G, 5 wood, 3 stone — player has 210G, 7 wood, 7 stone!)
  const repair = await api('/api/world/buildings/farmhouse/repair', {
    method: 'POST',
    token,
    idempotencyKey: 'repair-farmhouse-1',
  });
  assert.equal(repair.status, 200);
  assert.equal(repair.data.player.worldState.houseRepaired, true);
  assert.equal(repair.data.player.worldState.flags.basic_decoration, true);
  assert.equal(repair.data.player.gold, 130); // 210 - 80
  assert.equal(
    repair.data.inventory.find((i) => i.itemId === 'wood')?.quantity,
    2, // 7 - 5
  );
  assert.equal(
    repair.data.inventory.find((i) => i.itemId === 'stone')?.quantity,
    4, // 7 - 3
  );

  // Second repair with a different key is rejected as 409 Conflict
  const repairAgain = await api('/api/world/buildings/farmhouse/repair', {
    method: 'POST',
    token,
    idempotencyKey: 'repair-farmhouse-2',
  });
  assert.equal(repairAgain.status, 409);

  // Reload full snapshot -> worldState & claimed quests persisted cleanly
  const reloaded = await api('/api/game/state', { token });
  assert.equal(reloaded.status, 200);
  assert.equal(reloaded.data.player.worldState.houseRepaired, true);
  assert.equal(
    reloaded.data.quests.find((q) => q.questId === 'quest_001')?.status,
    'CLAIMED',
  );
  assert.equal(
    reloaded.data.quests.find((q) => q.questId === 'quest_005')?.status,
    'CLAIMED',
  );
});

test('Phase 3 E2E: Barn, Livestock concurrent collect protection, Mia Orders & NPC Gifting', async () => {
  const guest = await api('/api/auth/guest', { method: 'POST' });
  assert.equal(guest.status, 201);
  const token = guest.data.accessToken;
  const playerId = guest.data.snapshot.player.id;
  const playerObjectId = new mongoose.Types.ObjectId(playerId);

  // Buying chicken before building barn must be rejected
  const buyBeforeBarn = await api('/api/livestock/buy', {
    method: 'POST',
    token,
    body: { animalType: 'chicken' },
    idempotencyKey: 'buy-chicken-before-barn',
  });
  assert.equal(buyBeforeBarn.status, 400);

  // Set test player to Lv.3 with gold & materials for barn + chicken + order + gift
  await directConn.collection('players').updateOne(
    { _id: playerObjectId },
    { $set: { level: 3, xp: 200, gold: 400 } },
  );
  await directConn.collection('player_items').insertMany([
    { playerId: playerObjectId, itemId: 'wood', quantity: 6 },
    { playerId: playerObjectId, itemId: 'stone', quantity: 4 },
    { playerId: playerObjectId, itemId: 'wheat', quantity: 10 },
    { playerId: playerObjectId, itemId: 'carrot', quantity: 10 },
  ]);

  // 1. Build livestock_barn
  const builtBarn = await api('/api/world/buildings/livestock_barn/repair', {
    method: 'POST',
    token,
    idempotencyKey: 'build-barn-1',
  });
  assert.equal(builtBarn.status, 200);
  assert.equal(builtBarn.data.player.worldState.barnBuilt, true);
  assert.equal(builtBarn.data.player.gold, 280); // 400 - 120

  // 2. Buy chicken twice with SAME X-Idempotency-Key -> charged ONCE & only 1 chicken created
  const buyChicken1 = await api('/api/livestock/buy', {
    method: 'POST',
    token,
    body: { animalType: 'chicken' },
    idempotencyKey: 'buy-chicken-idem-1',
  });
  const buyChickenReplay = await api('/api/livestock/buy', {
    method: 'POST',
    token,
    body: { animalType: 'chicken' },
    idempotencyKey: 'buy-chicken-idem-1',
  });
  assert.equal(buyChicken1.status, 200);
  assert.equal(buyChickenReplay.status, 200);
  assert.equal(buyChicken1.data.animals.length, 1);
  assert.equal(buyChickenReplay.data.player.gold, 160); // 280 - 120

  // 3. Feed chicken -> early collect rejected -> 3x concurrent collect -> ONLY 1 succeeds!
  const fed = await api('/api/livestock/0/feed', { method: 'POST', token });
  assert.equal(fed.status, 200);
  assert.equal(fed.data.animals[0].state, 'PRODUCING');

  const earlyCollect = await api('/api/livestock/0/collect', { method: 'POST', token });
  assert.equal(earlyCollect.status, 400);

  await directConn.collection('player_animals').updateOne(
    { playerId: playerObjectId, slotIndex: 0 },
    { $set: { readyAt: new Date(Date.now() - 2000) } },
  );

  const collectRace = await Promise.all([
    api('/api/livestock/0/collect', { method: 'POST', token }),
    api('/api/livestock/0/collect', { method: 'POST', token }),
    api('/api/livestock/0/collect', { method: 'POST', token }),
  ]);
  assert.deepEqual(collectRace.map((r) => r.status).sort(), [200, 409, 409]);

  const afterCollect = await api('/api/game/state', { token });
  assert.equal(
    afterCollect.data.inventory.find((i) => i.itemId === 'egg')?.quantity,
    1,
  );

  // 4. Deliver order slot 0 (seed deterministic order first to guarantee items in inventory)
  await directConn.collection('player_orders').updateOne(
    { playerId: playerObjectId, slotIndex: 0 },
    {
      $set: {
        customerNpcId: 'mia',
        title: 'Test Order Mia',
        items: [{ itemId: 'wheat', quantity: 2 }],
        rewardGold: 65,
        rewardXp: 25,
        rewardFriendship: 15,
      },
    },
  );

  const delivered = await api('/api/orders/0/deliver', {
    method: 'POST',
    token,
    idempotencyKey: 'deliver-order-0',
  });
  assert.equal(delivered.status, 200);
  assert.equal(delivered.data.deliveredGold, 65);
  assert.equal(
    delivered.data.relationships.find((r) => r.npcId === 'mia')?.points,
    15,
  );

  // 5. Gift Henry his favorite crop (carrot -> +25 friendship points!)
  const gifted = await api('/api/relationships/henry/gift', {
    method: 'POST',
    token,
    body: { itemId: 'carrot' },
    idempotencyKey: 'gift-henry-1',
  });
  assert.equal(gifted.status, 200);
  assert.equal(gifted.data.isFavorite, true);
  assert.equal(gifted.data.pointsGained, 25);
  assert.equal(
    gifted.data.relationships.find((r) => r.npcId === 'henry')?.points,
    25,
  );
});

test('Phase 4 (Chapter 3) E2E: Eastern Forest foraging CAS, wooden bridge repair, Lake fishing & Luna codex', async () => {
  const guest = await api('/api/auth/guest', { method: 'POST' });
  assert.equal(guest.status, 201);
  const token = guest.data.accessToken;
  const playerId = guest.data.snapshot.player.id;
  const playerObjectId = new mongoose.Types.ObjectId(playerId);

  // 1. Foraging rejected at Lv.1 before forestUnlocked
  const lockedForage = await api('/api/forest/spots/0/forage', {
    method: 'POST',
    token,
  });
  assert.equal(lockedForage.status, 403);

  // 2. Fishing rejected before bridge is repaired
  const lockedFish = await api('/api/forest/fish', {
    method: 'POST',
    token,
  });
  assert.equal(lockedFish.status, 400);

  // Promote player to Lv.5 with materials & gold for bridge
  await directConn.collection('players').updateOne(
    { _id: playerObjectId },
    { $set: { level: 5, xp: 500, gold: 400 } },
  );
  await directConn.collection('player_items').insertMany([
    { playerId: playerObjectId, itemId: 'wood', quantity: 10 },
    { playerId: playerObjectId, itemId: 'stone', quantity: 6 },
  ]);

  // 3. Concurrent forage on spot 0 -> ONLY 1 succeeds (200), 2 conflict (409)
  const forageRace = await Promise.all([
    api('/api/forest/spots/0/forage', { method: 'POST', token }),
    api('/api/forest/spots/0/forage', { method: 'POST', token }),
    api('/api/forest/spots/0/forage', { method: 'POST', token }),
  ]);
  assert.deepEqual(forageRace.map((r) => r.status).sort(), [200, 409, 409]);

  const wonForage = forageRace.find((r) => r.status === 200);
  const foundItemId = wonForage.data.foundItem.itemId;
  assert.equal(wonForage.data.isNewDiscovery, true);
  assert.ok(wonForage.data.player.discoveredItems.includes(foundItemId));
  assert.equal(wonForage.data.player.worldState.forestUnlocked, true);

  // 4. Repair forest_bridge
  const bridge = await api('/api/world/buildings/forest_bridge/repair', {
    method: 'POST',
    token,
    idempotencyKey: 'repair-forest-bridge-1',
  });
  assert.equal(bridge.status, 200);
  assert.equal(bridge.data.player.worldState.bridgeRepaired, true);
  assert.equal(bridge.data.player.gold, 140); // 400 - 260

  // 5. Concurrent fishing at Forest Lake -> ONLY 1 succeeds (200), 2 conflict (409)
  const fishRace = await Promise.all([
    api('/api/forest/fish', { method: 'POST', token }),
    api('/api/forest/fish', { method: 'POST', token }),
    api('/api/forest/fish', { method: 'POST', token }),
  ]);
  assert.deepEqual(fishRace.map((r) => r.status).sort(), [200, 409, 409]);

  const wonFish = fishRace.find((r) => r.status === 200);
  assert.equal(wonFish.data.isNewDiscovery, true);
  assert.ok(wonFish.data.player.discoveredItems.includes(wonFish.data.caughtFish.itemId));

  // 6. Gift the foraged botanical to Luna
  const giftLuna = await api('/api/relationships/luna/gift', {
    method: 'POST',
    token,
    body: { itemId: foundItemId },
    idempotencyKey: 'gift-luna-1',
  });
  assert.equal(giftLuna.status, 200);
  assert.ok(
    giftLuna.data.relationships.find((r) => r.npcId === 'luna')?.points >= 12,
  );
});
