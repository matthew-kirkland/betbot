import { Injectable } from "@nestjs/common";

@Injectable()
export class ArbDetectorService {
  constructor() {}

  async scanForArbitrage(ids: Array<string>) {
    // scan database for arbitrage, only checking against events just touched
  }
}