import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { IdempotencyKey, type IdempotencyKeyDocument } from './schemas';

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 11000
  );
}

@Injectable()
export class IdempotencyService {
  constructor(
    @InjectModel(IdempotencyKey.name)
    private readonly idempotencyModel: Model<IdempotencyKeyDocument>,
  ) {}

  async runIdempotent<T>(
    playerId: string,
    rawKey: string | undefined,
    endpoint: string,
    work: () => Promise<T>,
  ): Promise<T> {
    const key = rawKey?.trim();
    if (!key) {
      return work();
    }

    const playerObjectId = new Types.ObjectId(playerId);

    try {
      await this.idempotencyModel.create({
        playerId: playerObjectId,
        key,
        endpoint,
        statusCode: 0,
        responseBody: null,
      });
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }

      const existing = await this.idempotencyModel
        .findOne({ playerId: playerObjectId, key })
        .lean();

      if (existing && existing.statusCode === 200) {
        return existing.responseBody as T;
      }

      throw new ConflictException(
        'Yêu cầu đang được xử lý hoặc đã gửi trùng, vui lòng chờ giây lát.',
      );
    }

    try {
      const result = await work();
      await this.idempotencyModel.updateOne(
        { playerId: playerObjectId, key },
        { $set: { statusCode: 200, responseBody: result } },
      );
      return result;
    } catch (error) {
      await this.idempotencyModel.deleteOne({
        playerId: playerObjectId,
        key,
        statusCode: 0,
      });
      throw error;
    }
  }
}
