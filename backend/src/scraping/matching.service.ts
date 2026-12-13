import { Injectable } from "@nestjs/common";
import { NormalizedEvent } from "./types.js";

@Injectable()
export class MatchingService {
  constructor() {}

  async resolveEvent(bookmaker: string, e: NormalizedEvent): Promise<string | null> {
    // 1. exact team_aliases lookup for both teams + start_time within ±30 min
    // 2. fuzzy fallback (only if confident)
    // 3. otherwise leave bookmaker_events.event_id NULL and return null
    return null;
  }
}