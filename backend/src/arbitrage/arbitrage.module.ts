import { Module } from "@nestjs/common";
import { ArbDetectorService } from "./arb-detector.service.js";
import { ArbitrageCalculator } from "./arb-calculator.js";
import { TypeOrmModule } from "@nestjs/typeorm";
import { BookmakerEvent } from "../database/entities/bookmaker-event.entity.js";
import { ArbOpportunity } from "../database/entities/arb-opportunity.entity.js";
import { Market } from "../database/entities/market.entity.js";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ArbOpportunity,
      BookmakerEvent,
      Market,
    ]),
  ],
  providers: [ArbitrageCalculator, ArbDetectorService],
  exports: [ArbDetectorService],
})
export class ArbitrageModule {}
