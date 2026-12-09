import { Module } from "@nestjs/common";
import { ArbitrageCalculator } from "./arb-calculator.js";

@Module({
  imports: [],
  providers: [ArbitrageCalculator],
  exports: [ArbitrageCalculator],
})
export class ArbitrageModule {}
