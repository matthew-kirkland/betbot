import { NestFactory } from "@nestjs/core";
import { BotModule } from "./bot/bot.module.js";
import { logLevels } from "./utils/logging.js";

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(
    BotModule,
    {
      logger: logLevels()
    },
  );
  app.enableShutdownHooks();
}
void bootstrap();
