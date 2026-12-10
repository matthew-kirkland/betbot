import { Module } from "@nestjs/common";
import { SchedulerService } from "./scheduler.service.js";
import { ConfigModule } from "@nestjs/config";
import { ScheduleModule } from "@nestjs/schedule";
import { ScrapingModule } from "../scraping/scraper.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    ScrapingModule,
  ],
  providers: [SchedulerService],
})
export class WorkerModule {}
