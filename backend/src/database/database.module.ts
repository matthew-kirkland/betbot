import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BookmakerEventRepository } from "./repositories/bookmaker-event.repository.js";

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DATABASE_URL,
      synchronize: false,
    }),
  ],
  providers: [BookmakerEventRepository],
  exports: [TypeOrmModule, BookmakerEventRepository],
})
export class DatabaseModule {}

