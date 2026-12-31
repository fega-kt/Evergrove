import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { ClientSession, Connection } from 'mongoose';

const READY_STATE_LABELS: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

@Injectable()
export class DatabaseService {
  private readonly logger = new Logger(DatabaseService.name);

  constructor(@InjectConnection() private readonly connection: Connection) {}

  getStatus(): { connected: boolean; state: string } {
    const readyState = this.connection.readyState;
    return {
      connected: readyState === 1,
      state: READY_STATE_LABELS[readyState] ?? 'unknown',
    };
  }

  /**
   * Executes a multi-document MongoDB transaction when backed by a Replica Set / Atlas.
   * Falls back cleanly without a transaction on standalone dev instances while logging a warning.
   */
  async runInTransaction<T>(work: (session?: ClientSession) => Promise<T>): Promise<T> {
    const session = await this.connection.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('Transaction numbers are only allowed on a replica set')) {
        this.logger.warn(
          'MongoDB is running in standalone mode without Replica Set — executing without multi-doc transaction. Enable replicaSet=rs0 (or MongoDB Atlas) for full ACID transactions.',
        );
        return work(undefined);
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }
}
