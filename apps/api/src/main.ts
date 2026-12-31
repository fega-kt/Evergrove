import 'reflect-metadata';
import { getServers, setServers } from 'node:dns';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { GAME_DATA } from '@happy-valley/game-data';
import { AppModule } from './app.module';

// Workaround for Windows Node.js c-ares SRV lookup failing when only loopback DNS is reported
const reportedDns = getServers();
if (
  reportedDns.length > 0 &&
  reportedDns.every((server) => server === '127.0.0.1' || server === '::1')
) {
  setServers(['8.8.8.8', '1.1.1.1']);
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const corsOrigin = config.get<string>('CORS_ORIGIN') ?? 'http://localhost:5173';
  app.enableCors({
    origin: corsOrigin.split(',').map((origin) => origin.trim()),
    credentials: true,
  });

  const port = Number(config.get<string>('PORT') ?? 3001);
  await app.listen(port);

  logger.log(
    `Happy Valley API listening on http://localhost:${port}/api | Loaded ${GAME_DATA.crops.length} crops, ${GAME_DATA.items.length} items, ${GAME_DATA.chapters.length} chapters, ${GAME_DATA.quests.length} quests`,
  );
}

void bootstrap();
