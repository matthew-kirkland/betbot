import { NestFactory } from "@nestjs/core";
import { BotModule } from "./bot/bot.module.js";

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(BotModule);
  app.enableShutdownHooks();
}
void bootstrap();
