import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import type { AuthResponseDto } from '@happy-valley/shared';
import { AuthService } from './auth.service';
import { CurrentPlayer, type AuthenticatedPlayer } from './auth.types';
import { LinkAccountDto, LoginDto, RegisterDto } from './dto/auth.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('guest')
  @HttpCode(HttpStatus.CREATED)
  createGuest(): Promise<AuthResponseDto> {
    return this.authService.createGuest();
  }

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.authService.login(dto);
  }

  @Post('link-account')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  linkAccount(
    @CurrentPlayer() user: AuthenticatedPlayer,
    @Body() dto: LinkAccountDto,
  ): Promise<AuthResponseDto> {
    return this.authService.linkAccount(user.playerId, dto);
  }
}
