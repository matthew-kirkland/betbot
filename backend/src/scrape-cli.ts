import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ScrapingModule } from "./scraping/scraper.module.js";
import { NestFactory } from "@nestjs/core";
import { ScraperService } from "./scraping/scraper.service.js";

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), ScrapingModule],
})
class ScrapeOnceModule {}

async function main() {
  const app = await NestFactory.createApplicationContext(
    ScrapeOnceModule,
  );
  const scrape = app.get(ScraperService);
  await scrape.run(scrape.findAdapterByName(process.argv[2]));
  await app.close();
}
void main();
