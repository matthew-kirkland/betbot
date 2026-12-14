import { Module } from "@nestjs/common";
import { ArbListenerService } from "./arb-listener.service.js";

@Module({
  providers: [ArbListenerService],
  exports: [ArbListenerService]
})
export class NotificationsModule {}
