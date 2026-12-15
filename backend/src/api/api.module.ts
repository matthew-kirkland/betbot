import { Module } from "@nestjs/common";
import { ApiController } from "./api.controller.js";
import { ApiService } from "./api.service.js";
import { DatabaseModule } from "../database/database.module.js";

@Module({
  imports: [DatabaseModule],
  controllers: [ApiController],
  providers: [ApiService],
})
export class ApiModule {}
