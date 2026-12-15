import { NestFactory } from "@nestjs/core";
import { WorkerModule } from "./worker/worker.module.js";
import { logLevels } from "./utils/logging.js";

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(
    WorkerModule,
    {
      logger: logLevels()
    },
  );
  app.enableShutdownHooks();
}
void bootstrap();
