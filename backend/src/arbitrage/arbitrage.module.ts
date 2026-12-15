import { Module } from "@nestjs/common";
import { ArbDetectorService } from "./arb-detector.service.js";
import { ArbitrageCalculator } from "./arb-calculator.js";
import { DatabaseModule } from "../database/database.module.js";

@Module({
  imports: [DatabaseModule],
  providers: [ArbitrageCalculator, ArbDetectorService],
  exports: [ArbDetectorService],
})
export class ArbitrageModule {}
