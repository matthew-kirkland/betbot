import { Injectable } from "@nestjs/common";
import { BookmakerEvent } from "../entities/bookmaker-event.entity.js";
import { IsNull, Repository } from "typeorm";
import { DataSource } from "typeorm";
import { NormalizedEvent } from "../../scraping/types.js";

@Injectable()
export class BookmakerEventRepository extends Repository<BookmakerEvent> {
  constructor(private readonly dataSource: DataSource) {
    super(BookmakerEvent, dataSource.createEntityManager());
  }

  async upsertListing(bookmakerId: string, event: NormalizedEvent): Promise<BookmakerEvent> {
    await this.upsert(
      {
        bookmakerId,
        externalId: String(event.externalId),
        rawHomeName: event.rawHomeName,
        rawAwayName: event.rawAwayName,
        rawCompetition: event.rawCompetition ?? null,
        url: event.url,
        startTime: event.startTime,
      },
      ['bookmakerId', 'externalId'],
    );
    return this.findOneByOrFail({ bookmakerId, externalId: String(event.externalId) });
  }

  findUnmatched() {
    return this.find({ where: { eventId: IsNull() }, order: { startTime: 'ASC' } });
  }
}
