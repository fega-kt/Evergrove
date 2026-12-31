import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import { randomBytes } from 'node:crypto';
import { Types, type Model } from 'mongoose';
import type { AuthResponseDto } from '@happy-valley/shared';
import { Player, type PlayerDocument } from '../../database/schemas';
import { GameStateService } from '../game/game-state.service';
import type { LinkAccountDto, LoginDto, RegisterDto } from './dto/auth.dto';
import { hashPassword, verifyPassword } from './password.util';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(Player.name) private readonly playerModel: Model<PlayerDocument>,
    private readonly jwtService: JwtService,
    private readonly gameStateService: GameStateService,
  ) {}

  private async signAuthResponse(player: PlayerDocument): Promise<AuthResponseDto> {
    const accessToken = await this.jwtService.signAsync({
      sub: player._id.toString(),
      username: player.username,
    });
    const snapshot = await this.gameStateService.getSnapshot(player._id.toString());
    return { accessToken, snapshot };
  }

  async createGuest(): Promise<AuthResponseDto> {
    const suffix = randomBytes(3).toString('hex').toUpperCase();
    const username = `Farmer_${suffix}`;

    const player = await this.playerModel.create({
      username,
      isGuest: true,
      gold: 50,
      xp: 0,
      level: 1,
    });

    await this.gameStateService.initializeNewPlayerState(player._id);
    return this.signAuthResponse(player);
  }

  async register(dto: RegisterDto): Promise<AuthResponseDto> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const cleanUsername = dto.username.trim();

    const existing = await this.playerModel.findOne({
      $or: [{ email: normalizedEmail }, { username: cleanUsername }],
    });
    if (existing) {
      if (existing.email === normalizedEmail) {
        throw new ConflictException('Email này đã được đăng ký.');
      }
      throw new ConflictException('Tên nông dân này đã có người dùng.');
    }

    const player = await this.playerModel.create({
      username: cleanUsername,
      email: normalizedEmail,
      passwordHash: hashPassword(dto.password),
      isGuest: false,
      gold: 50,
      xp: 0,
      level: 1,
    });

    await this.gameStateService.initializeNewPlayerState(player._id);
    return this.signAuthResponse(player);
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const player = await this.playerModel
      .findOne({ email: normalizedEmail })
      .select('+passwordHash');

    if (!player || !player.passwordHash || !verifyPassword(dto.password, player.passwordHash)) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng.');
    }

    return this.signAuthResponse(player);
  }

  async linkAccount(playerId: string, dto: LinkAccountDto): Promise<AuthResponseDto> {
    const objectId = new Types.ObjectId(playerId);
    const player = await this.playerModel.findById(objectId);
    if (!player) {
      throw new UnauthorizedException('Không tìm thấy tài khoản hiện tại.');
    }
    if (!player.isGuest && player.email) {
      throw new BadRequestException('Tài khoản này đã được liên kết email rồi.');
    }

    const normalizedEmail = dto.email.trim().toLowerCase();
    const desiredUsername = dto.username?.trim() || player.username;

    const duplicate = await this.playerModel.findOne({
      _id: { $ne: objectId },
      $or: [{ email: normalizedEmail }, { username: desiredUsername }],
    });
    if (duplicate) {
      if (duplicate.email === normalizedEmail) {
        throw new ConflictException('Email này đã thuộc về tài khoản khác.');
      }
      throw new ConflictException('Tên nông dân này đã có người dùng.');
    }

    player.email = normalizedEmail;
    player.username = desiredUsername;
    player.passwordHash = hashPassword(dto.password);
    player.isGuest = false;
    await player.save();

    return this.signAuthResponse(player);
  }
}
