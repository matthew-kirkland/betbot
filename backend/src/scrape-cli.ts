import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ScrapingModule } from "./scraping/scraper.module.js";
import { NestFactory } from "@nestjs/core";
import { ScraperService } from "./scraping/scraper.service.js";
import { DatabaseModule } from "./database/database.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    ScrapingModule,
    DatabaseModule,
  ],
})
class ScrapeCliModule {}

async function main() {
  console.log('DATABASE_URL:', process.env.DATABASE_URL);
  const app = await NestFactory.createApplicationContext(
    ScrapeCliModule,
  );
  const scrape = app.get(ScraperService);
  await scrape.run(scrape.findAdapterByName(process.argv[2]));
  await app.close();
}
void main();
