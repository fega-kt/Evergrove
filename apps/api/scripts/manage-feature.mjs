import { getServers, setServers } from 'node:dns';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import mongoose from 'mongoose';

const reportedDns = getServers();
if (
  reportedDns.length > 0 &&
  reportedDns.every((server) => server === '127.0.0.1' || server === '::1')
) {
  setServers(['8.8.8.8', '1.1.1.1']);
}

function loadEnvUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  const envPath = resolve(import.meta.dirname, '..', '.env');
  const text = readFileSync(envPath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^MONGODB_URI=(.+)$/);
    if (m) return m[1].trim();
  }
  throw new Error('Missing MONGODB_URI in apps/api/.env');
}

async function resolvePlayer(playersCol, identifier) {
  if (mongoose.Types.ObjectId.isValid(identifier) && String(new mongoose.Types.ObjectId(identifier)) === identifier) {
    const byId = await playersCol.findOne({ _id: new mongoose.Types.ObjectId(identifier) });
    if (byId) return byId;
  }
  const lowered = identifier.trim().toLowerCase();
  return playersCol.findOne({
    $or: [
      { email: lowered },
      { username: new RegExp(`^${identifier.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    ],
  });
}

async function main() {
  const [action, identifier, featureArg = 'AUTO_FARM', ...noteParts] = process.argv.slice(2);
  if (!action || !['grant', 'revoke', 'list'].includes(action)) {
    console.log('Usage:');
    console.log('  node scripts/manage-feature.mjs list');
    console.log('  node scripts/manage-feature.mjs grant <playerId|username|email> [AUTO_FARM] [note]');
    console.log('  node scripts/manage-feature.mjs revoke <playerId|username|email> [AUTO_FARM]');
    process.exit(1);
  }

  const uri = loadEnvUri();
  const conn = await mongoose.createConnection(uri).asPromise();
  const playersCol = conn.collection('players');
  const featuresCol = conn.collection('player_features');

  try {
    await featuresCol.createIndex({ playerId: 1, featureKey: 1 }, { unique: true });

    if (action === 'list') {
      const rows = await featuresCol.find({}).toArray();
      if (rows.length === 0) {
        console.log('No records in player_features.');
      } else {
        for (const row of rows) {
          const player = await playersCol.findOne(
            { _id: row.playerId },
            { projection: { username: 1, email: 1 } },
          );
          console.log(
            `${row.enabled ? '[ON ]' : '[OFF]'} ${row.featureKey} | playerId=${row.playerId} | user=${player?.username ?? '?'}${player?.email ? ` (${player.email})` : ''}${row.note ? ` | note=${row.note}` : ''}`,
          );
        }
      }
      return;
    }

    if (!identifier) {
      throw new Error('Please provide playerId, username, or email.');
    }

    const player = await resolvePlayer(playersCol, identifier);
    if (!player) {
      throw new Error(`Player not found for "${identifier}".`);
    }

    const featureKey = featureArg.trim().toUpperCase();
    const note = noteParts.join(' ').trim() || null;

    if (action === 'grant') {
      await featuresCol.updateOne(
        { playerId: player._id, featureKey },
        {
          $set: {
            enabled: true,
            ...(note ? { note } : {}),
            updatedAt: new Date(),
          },
          $setOnInsert: {
            playerId: player._id,
            featureKey,
            expiresAt: null,
            createdAt: new Date(),
          },
        },
        { upsert: true },
      );
      console.log(`Granted ${featureKey} -> playerId=${player._id} (${player.username})`);
    } else if (action === 'revoke') {
      await featuresCol.updateOne(
        { playerId: player._id, featureKey },
        { $set: { enabled: false, updatedAt: new Date() } },
      );
      console.log(`Revoked ${featureKey} -> playerId=${player._id} (${player.username})`);
    }
  } finally {
    await conn.close();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
