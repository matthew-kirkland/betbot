import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BookmakerEventRepository } from "./repositories/bookmaker-event.repository.js";
import { Bookmaker } from "./entities/bookmaker.entity.js";
import { Market } from "./entities/market.entity.js";
import { ArbOpportunity } from "./entities/arb-opportunity.entity.js";
import { BookmakerEvent } from "./entities/bookmaker-event.entity.js";
import { Competition } from "./entities/competition.entity.js";
import { CurrentOdds } from "./entities/current-odds.entity.js";
import { OddsHistory } from "./entities/odds-history.entity.js";
import { SportEvent } from "./entities/sport-event.entity.js";
import { Sport } from "./entities/sport.entity.js";
import { TeamAlias } from "./entities/team-alias.entity.js";
import { Team } from "./entities/team.entity.js";
import { ConfigService } from "@nestjs/config";

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.getOrThrow<string>('DATABASE_URL'),
        synchronize: false,
        autoLoadEntities: true,
      }),
    }),
    TypeOrmModule.forFeature([
      ArbOpportunity,
      BookmakerEvent,
      Bookmaker,
      Competition,
      CurrentOdds,
      Market,
      OddsHistory,
      SportEvent,
      Sport,
      TeamAlias,
      Team,
    ]),
  ],
  providers: [BookmakerEventRepository],
  exports: [TypeOrmModule, BookmakerEventRepository],
})
export class DatabaseModule {}
