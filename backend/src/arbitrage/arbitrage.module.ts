import { Module } from "@nestjs/common";
import { ArbDetectorService } from "./arb-detector.service.js";

@Module({
  imports: [],
  providers: [ArbDetectorService],
  exports: [ArbDetectorService],
})
export class ArbitrageModule {}
