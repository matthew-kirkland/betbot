import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { SchedulerRegistry } from "@nestjs/schedule";
import { ScraperService } from "../scraping/scraper.service.js";

@Injectable()
export class SchedulerService implements OnModuleInit {
  private readonly log = new Logger(SchedulerService.name);
  private readonly running = new Set<string>();

  constructor(
    private readonly scraperService: ScraperService,
    private readonly schedulerRegistry: SchedulerRegistry,
  ) {}

  onModuleInit() {
    // this.scrape.adapters.forEach((adapter, i) => {
    //   const handle = setInterval(() => void this.tick(adapter), adapter.intervalMs);
    //   this.schedulerRegistry.addInterval(adapter.name, handle); // Nest clears it on shutdown

    //   // staggered first run so every bookmaker doesn't start at the same instant
    //   setTimeout(() => void this.tick(adapter), i * 10_000);
    // });
  }

  // private async tick(adapter) {
  //   if (this.running.has(adapter.name)) {
  //     this.log.warn(`${adapter.name}: previous run still going, skipping`);
  //     return;
  //   }
  //   this.running.add(adapter.name);
  //   try {
  //     await this.scrape.run(adapter);
  //   } catch (err) {
  //     this.log.error(`${adapter.name} failed`, (err as Error).stack);
  //   } finally {
  //     this.running.delete(adapter.name);
  //   }
  // }
}
