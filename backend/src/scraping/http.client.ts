import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class HttpClient {
  private readonly log = new Logger(HttpClient.name);

  async get<T>(url: string): Promise<T | null> {
    this.log.verbose(`Fetching from ${url.split('?')[0]} at ${Date.now()}`)
    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000) 
    });
    const text = await res.text();
    if (!text) {
      this.log.warn(`empty body: ${res.status} ${url}`);
      return null;
    }
    return JSON.parse(text) as T;
  }
}
