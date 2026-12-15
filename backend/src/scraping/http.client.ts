import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class HttpClient {
  private readonly log = new Logger(HttpClient.name);

  async get<T>(url: string): Promise<T> {
    this.log.verbose(`Fetching from ${url.split('?')[0]} at ${Date.now()}`)
    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000) 
    });
    return res.json();
  }
}
