import { Injectable } from "@nestjs/common";

@Injectable()
export class HttpClient {
  async get<T>(url: string): Promise<T> {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(15000) 
    });
    return res.json();
  }
}
