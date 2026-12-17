import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { SchedulerRegistry } from "@nestjs/schedule";
import { ScraperService } from "../scraping/scraper.service.js";
import { BookmakerAdapter } from "../scraping/types.js";

@Injectable()
export class SchedulerService implements OnModuleInit {
  private readonly log = new Logger(SchedulerService.name);
  private readonly running = new Set<string>();

  constructor(
    private readonly scraperService: ScraperService,
    private readonly schedulerRegistry: SchedulerRegistry,
  ) {}

  onModuleInit() {
    this.scraperService.adapters.forEach((adapter, i) => {
      const handle = setInterval(() => void this.tick(adapter), adapter.intervalMs);
      this.schedulerRegistry.addInterval(adapter.name, handle);

      // staggered first run so every bookmaker doesn't start at the same instant
      setTimeout(() => void this.tick(adapter), i * 10_000);
    });
  }

  private async tick(adapter: BookmakerAdapter) {
    if (this.running.has(adapter.name)) {
      this.log.warn(`${adapter.name}: previous run still going, skipping`);
      return;
    }
    this.running.add(adapter.name);
    try {
      this.log.log(`Now running ${adapter.name}`);
      await this.scraperService.run(adapter);
    } catch (e) {
      this.log.error(`${adapter.name} failed`, (e as Error).stack);
    } finally {
      this.running.delete(adapter.name);
    }
  }
}
