import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

export interface AuthenticatedPlayer {
  playerId: string;
  username: string;
}

export const CurrentPlayer = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedPlayer => {
    const request = ctx.switchToHttp().getRequest<{ user: AuthenticatedPlayer }>();
    return request.user;
  },
);
