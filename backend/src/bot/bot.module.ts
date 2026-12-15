import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { DatabaseModule } from "../database/database.module.js";
import { BotService } from "./bot.service.js";
import { NotificationsModule } from "../notifications/notifications.module.js";

@Module({
  imports: [
    DatabaseModule,
    NotificationsModule,
    ConfigModule.forRoot({ isGlobal: true }),
  ],
  providers: [BotService],
})
export class BotModule {}
